import type { ToolContext } from '../../kit/types';
import { h, field, input, checkbox, segmented, copyButton, announce, debounce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { imageQueue, imageStyles, runControls, loadBitmap, rasterizeSvg, bitmapPixels, valueRange, took, isAbort } from '../convert-image/client';
import { PNG_FILES, ICO_SIZES, webManifest, htmlSnippet, checkLetters, cornerRadius } from './logic';
import type { In, Out } from './worker';

const CSS = `
.fv-prev { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-end; }
.fv-prev figure { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.fv-prev figcaption { font: 400 12px/1 var(--mono); color: var(--muted); }
.fv-prev canvas { image-rendering: pixelated; background: repeating-conic-gradient(var(--paper-2) 0% 25%, var(--card) 0% 50%) 50% / 8px 8px; border: 1px solid var(--rule); }
.fv-tab { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 10px 10px 0 0; background: var(--card); border: 1px solid var(--rule); border-bottom: 0; font-size: 13px; }
`;

type Shape = 'square' | 'rounded' | 'circle';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let source: 'image' | 'text' = 'image';
  let bmp: CanvasImageSource | null = null;
  let svgFile: File | null = null;
  let shape: Shape = 'square';
  let padding = 0;
  const letters = input({ value: 'F', maxlength: '6', autocomplete: 'off' });
  const fg = input({ type: 'color', value: '#f3efe6' });
  const bg = input({ type: 'color', value: '#1b1a17' });
  const transparent = checkbox('Transparent background', true, () => redraw());
  const siteName = input({ value: '', placeholder: 'My site' });
  const theme = input({ type: 'color', value: '#ffffff' });
  const prevBox = h('div', { class: 'fv-prev', 'aria-label': 'Favicon previews' });
  const sizes = [16, 32, 48, 180];
  const prevs = sizes.map((s) => h('canvas', { width: s, height: s, role: 'img', 'aria-label': `${s} pixel preview`, style: `width:${Math.max(s, 48)}px;height:${Math.max(s, 48)}px` }));
  const tabIcon = h('canvas', { width: 16, height: 16, style: 'width:16px;height:16px', 'aria-hidden': 'true' });
  const tabName = h('span', null, 'My site');
  prevBox.append(h('figure', null, h('span', { class: 'fv-tab' }, tabIcon, tabName), h('figcaption', null, 'In a tab')), ...prevs.map((c, i) => h('figure', null, c, h('figcaption', null, `${sizes[i]} px`))));
  const snippetSlot = h('div', { class: 'stack' });

  /** Draw the icon at `size` px. `opaque` forces a solid background (Apple). */
  const compose = (size: number, opaque = false): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    const r = cornerRadius(shape, size);
    const solid = opaque || source === 'text' || !transparent.input.checked;
    if (opaque && shape !== 'square') { g.fillStyle = transparent.input.checked && source === 'image' ? '#ffffff' : bg.value; g.fillRect(0, 0, size, size); }
    g.save();
    g.beginPath(); g.roundRect(0, 0, size, size, opaque ? 0 : r); g.clip();
    if (solid) { g.fillStyle = transparent.input.checked && source === 'image' ? '#ffffff' : bg.value; g.fillRect(0, 0, size, size); }
    const pad = (size * padding) / 100;
    if (source === 'image' && bmp) {
      const iw = (bmp as ImageBitmap).width, ih = (bmp as ImageBitmap).height;
      const s = Math.min((size - 2 * pad) / iw, (size - 2 * pad) / ih);
      g.imageSmoothingQuality = 'high';
      g.drawImage(bmp, (size - iw * s) / 2, (size - ih * s) / 2, iw * s, ih * s);
    } else if (source === 'text') {
      const t = letters.value.trim();
      const n = [...t].length || 1;
      g.fillStyle = fg.value;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      let fs = (size - 2 * pad) * (n === 1 ? 0.72 : n === 2 ? 0.56 : 0.42);
      g.font = `700 ${fs}px "Plex Sans", ui-sans-serif, system-ui, sans-serif`;
      const w = g.measureText(t).width;
      if (w > size - 2 * pad) { fs *= (size - 2 * pad) / w; g.font = `700 ${fs}px "Plex Sans", ui-sans-serif, system-ui, sans-serif`; }
      g.fillText(t, size / 2, size / 2 + fs * 0.04);
    }
    g.restore();
    return c;
  };
  const redraw = () => {
    const ready = source === 'text' ? !checkLetters(letters.value) : !!bmp;
    controls.setEnabled(ready);
    if (!ready) { [...prevs, tabIcon].forEach((c) => c.getContext('2d')!.clearRect(0, 0, c.width, c.height)); return; }
    const big = compose(512);
    for (const c of [...prevs, tabIcon]) { const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, c.width, c.height); }
    tabName.textContent = siteName.value || 'My site';
  };

  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, multiple: false, label: 'Drop a logo or icon', hint: 'Square SVG or PNG of 512 px or more works best. Nothing is uploaded.',
    onChange: (f) => { if (!f.length) { bmp = null; svgFile = null; redraw(); } },
    onSelect: async (f) => {
      ctx.error(null);
      try {
        svgFile = /\.svg$/i.test(f.name) || f.type === 'image/svg+xml' ? f : null;
        if (svgFile) { const px = await rasterizeSvg(f, { width: 1024, name: f.name }); bmp = await createImageBitmap(new ImageData(px.data as Uint8ClampedArray<ArrayBuffer>, px.width, px.height)); }
        else bmp = (await loadBitmap(f, { max: 2048 })).bitmap;
        const b = bmp as ImageBitmap;
        if (Math.min(b.width, b.height) < 180 && !svgFile) ctx.error(`This image is ${b.width} × ${b.height}. Icons up to 512 px will look soft; a larger or SVG source is better.`);
        redraw();
      } catch (e) { bmp = null; redraw(); ctx.error(e instanceof Error ? e.message : String(e)); }
    } });

  const letterErr = h('p', { class: 'notice notice--err', role: 'alert', hidden: true });
  letters.addEventListener('input', () => { const e = checkLetters(letters.value); letterErr.hidden = !e; letterErr.textContent = e || ''; redraw(); });
  [fg, bg, theme].forEach((x) => x.addEventListener('input', redraw));
  siteName.addEventListener('input', debounce(redraw, 150));
  const imagePane = h('div', { class: 'stack' }, queue.el);
  const textPane = h('div', { class: 'stack', hidden: true }, h('div', { class: 'im-opts' }, field('Letters', letters, 'One to three characters.'), field('Letter colour', fg)), letterErr);
  const srcSeg = segmented('Source', [{ value: 'image', label: 'From an image' }, { value: 'text', label: 'From letters' }], source, (v) => { source = v as 'image' | 'text'; imagePane.hidden = source !== 'image'; textPane.hidden = source !== 'text'; transparent.hidden = source === 'text'; redraw(); });
  const shapeSeg = segmented('Shape', [{ value: 'square', label: 'Square' }, { value: 'rounded', label: 'Rounded' }, { value: 'circle', label: 'Circle' }], shape, (v) => { shape = v as Shape; redraw(); });
  const pad = valueRange('Padding', 0, 30, 1, padding, (v) => { padding = v; redraw(); }, '%');

  const controls = runControls('Make favicons', async (signal, prog) => {
    ctx.reset();
    const t0 = performance.now();
    try {
      const master = bitmapPixels(compose(1024));
      const opaque = bitmapPixels(compose(1024, true));
      const res = await runJob<Out>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { master, opaque, pngs: PNG_FILES, ico: ICO_SIZES } satisfies In, { signal, onProgress: (p, l) => prog.set(p, l), transfer: [master.data.buffer as ArrayBuffer, opaque.data.buffer as ArrayBuffer] });
      const files = res.files.map((f) => makeFile(f.bytes, f.name));
      const tc = theme.value;
      const snippet = htmlSnippet(!!svgFile, tc);
      files.push(makeFile(webManifest(siteName.value.trim(), tc, tc), 'site.webmanifest', 'application/manifest+json'));
      if (svgFile) files.push(makeFile(await svgFile.arrayBuffer(), 'favicon.svg', 'image/svg+xml'));
      files.push(makeFile(snippet, 'favicon-tags.html', 'text/html'));
      ctx.emitResult({ files, summary: `${files.length} files: favicon.ico, PNG icons, web manifest and the HTML tags.` });
      ctx.statement({ title: 'Favicon statement', lines: files.slice(0, 10).map((f) => ({ label: f.name, value: formatBytes(f.size) })), total: { label: 'FILES', value: String(files.length) }, note: took(t0) });
      snippetSlot.replaceChildren(h('h2', { style: 'font-size:18px' }, 'Paste into your page head'), h('div', { class: 'code-out' }, h('pre', { class: 'out', tabindex: '0', 'aria-label': 'HTML tags' }, snippet), copyButton(() => snippet)));
      announce('Favicons ready.');
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });

  root.append(h('style', null, CSS), ...[imageStyles()].filter(Boolean) as Node[], srcSeg, imagePane, textPane,
    h('div', { class: 'panel stack' },
      h('div', { class: 'row' }, h('div', { class: 'stack', style: 'gap:6px' }, h('span', { class: 'label' }, 'Shape'), shapeSeg)),
      h('div', { class: 'im-opts' }, pad, field('Background', bg), field('Site name (for the manifest)', siteName), field('Theme colour', theme)), transparent),
    h('div', { class: 'panel stack' }, h('span', { class: 'label' }, 'Preview'), prevBox),
    controls.el, snippetSlot);
  redraw();
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles.slice(0, 1));
  return () => queue.destroy();
}
