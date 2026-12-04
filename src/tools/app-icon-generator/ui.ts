import type { ToolContext } from '../../kit/types';
import { h, field, input, checkbox, segmented, select, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { imageQueue, imageStyles, runControls, loadBitmap, rasterizeSvg, bitmapPixels, valueRange, took, isAbort } from '../convert-image/client';
import type { In, Out } from './worker';

const CSS = `
.ai-prev { display: flex; flex-wrap: wrap; gap: 22px; }
.ai-prev figure { margin: 0; display: flex; flex-direction: column; gap: 8px; align-items: center; }
.ai-prev figcaption { font: 400 12px/1 var(--mono); color: var(--muted); }
.ai-prev canvas { width: 120px; height: 120px; }
.ai-ios { border-radius: 22.37%; box-shadow: 0 1px 3px rgba(0,0,0,.25); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let bmp: ImageBitmap | null = null;
  let fit: 'cover' | 'contain' = 'contain';
  let padding = 0;
  const bg = input({ type: 'color', value: '#ffffff' });
  const ios = checkbox('iOS and iPadOS', true, () => redraw());
  const mac = checkbox('macOS', true, () => redraw());
  const android = checkbox('Android', true, () => redraw());
  const macShape = checkbox('Apply the macOS shape (rounded square with margin)', true, () => redraw());
  const iosSet = select([{ value: 'all', label: 'All sizes (every Xcode)' }, { value: 'single', label: 'Single 1024 px (Xcode 14 and later)' }], 'all');
  const transparentAndroid = checkbox('Keep transparency on Android', false, () => redraw());
  const cv = () => h('canvas', { width: 240, height: 240, role: 'img' });
  const pIos = cv(), pMac = cv(), pAnd = cv(), pRound = cv();
  pIos.classList.add('ai-ios');
  pIos.setAttribute('aria-label', 'iOS preview with the home screen mask'); pMac.setAttribute('aria-label', 'macOS preview'); pAnd.setAttribute('aria-label', 'Android square preview'); pRound.setAttribute('aria-label', 'Android round preview');
  const prev = h('div', { class: 'ai-prev' }, h('figure', null, pIos, h('figcaption', null, 'iOS')), h('figure', null, pMac, h('figcaption', null, 'macOS')), h('figure', null, pAnd, h('figcaption', null, 'Android')), h('figure', null, pRound, h('figcaption', null, 'Android round')));
  const prevPanel = h('div', { class: 'panel stack', hidden: true }, h('span', { class: 'label' }, 'Preview'), prev);

  const canvas = (n: number) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  /** The square artwork at n px; solid background unless `clear`. */
  const art = (n: number, clear = false) => {
    const c = canvas(n), g = c.getContext('2d')!;
    if (!clear) { g.fillStyle = bg.value; g.fillRect(0, 0, n, n); }
    if (!bmp) return c;
    const pad = (n * padding) / 100, box = n - 2 * pad;
    const s = fit === 'cover' ? Math.max(box / bmp.width, box / bmp.height) : Math.min(box / bmp.width, box / bmp.height);
    g.imageSmoothingQuality = 'high';
    g.save(); g.beginPath(); g.rect(pad, pad, box, box); g.clip();
    g.drawImage(bmp, (n - bmp.width * s) / 2, (n - bmp.height * s) / 2, bmp.width * s, bmp.height * s);
    g.restore();
    return c;
  };
  const shaped = (n: number, kind: 'mac' | 'round') => {
    const c = canvas(n), g = c.getContext('2d')!;
    g.save(); g.beginPath();
    if (kind === 'round') g.arc(n / 2, n / 2, n / 2, 0, Math.PI * 2);
    else { const m = n * 0.0977, s = n - 2 * m; g.roundRect(m, m, s, s, s * 0.225); }
    g.clip();
    const a = art(n, kind === 'round' && transparentAndroid.input.checked);
    g.drawImage(a, 0, 0);
    g.restore();
    return c;
  };
  const macArt = (n: number) => (macShape.input.checked ? shaped(n, 'mac') : art(n, true));
  const paint = (target: HTMLCanvasElement, src: HTMLCanvasElement) => { const g = target.getContext('2d')!; g.clearRect(0, 0, 240, 240); g.drawImage(src, 0, 0, 240, 240); };
  const redraw = () => {
    prevPanel.hidden = !bmp;
    controls.setEnabled(!!bmp && (ios.input.checked || mac.input.checked || android.input.checked));
    if (!bmp) return;
    paint(pIos, art(240)); paint(pMac, macArt(240)); paint(pAnd, art(240, transparentAndroid.input.checked)); paint(pRound, shaped(240, 'round'));
  };

  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, multiple: false, label: 'Drop your icon artwork', hint: '1024 × 1024 PNG or an SVG works best. Nothing is uploaded.',
    onChange: (f) => { if (!f.length) { bmp?.close(); bmp = null; redraw(); } },
    onSelect: async (f) => {
      ctx.error(null);
      try {
        bmp?.close();
        if (/\.svg$/i.test(f.name)) { const p = await rasterizeSvg(f, { width: 1024, name: f.name }); bmp = await createImageBitmap(new ImageData(p.data as Uint8ClampedArray<ArrayBuffer>, p.width, p.height)); }
        else bmp = (await loadBitmap(f, { max: 2048 })).bitmap;
        if (Math.min(bmp.width, bmp.height) < 1024) ctx.error(`This image is ${bmp.width} × ${bmp.height}. App stores expect 1024 × 1024, so the largest icons will be upscaled and look soft.`);
        redraw();
      } catch (e) { bmp = null; redraw(); ctx.error(e instanceof Error ? e.message : String(e)); }
    } });
  const fitSeg = segmented('Fit', [{ value: 'contain', label: 'Fit inside' }, { value: 'cover', label: 'Fill and crop' }], fit, (v) => { fit = v as 'cover' | 'contain'; redraw(); });
  const pad = valueRange('Padding', 0, 30, 1, padding, (v) => { padding = v; redraw(); }, '%');
  bg.addEventListener('input', redraw);

  const controls = runControls('Make app icons', async (signal, prog) => {
    ctx.reset();
    const t0 = performance.now();
    try {
      const px = (c: HTMLCanvasElement) => bitmapPixels(c);
      const job: In = {
        ios: ios.input.checked ? px(art(1024)) : null,
        mac: mac.input.checked ? px(macArt(1024)) : null,
        android: android.input.checked ? px(art(1024, transparentAndroid.input.checked)) : null,
        androidRound: android.input.checked ? px(shaped(1024, 'round')) : null,
        iosSet: iosSet.value as 'all' | 'single',
      };
      const res = await runJob<Out>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), job, { signal, onProgress: (p, l) => prog.set(p, l) });
      const files = res.files.map((f) => makeFile(f.bytes as BlobPart, f.name, f.name.endsWith('.json') ? 'application/json' : f.name.endsWith('.icns') ? 'image/icns' : 'image/png'));
      const groups = [['ios/', 'iOS'], ['macos/', 'macOS'], ['android/', 'Android']].map(([p, l]) => ({ l, n: files.filter((f) => f.name.startsWith(p)) })).filter((g) => g.n.length);
      ctx.emitResult({ files, summary: `${plural(files.length, 'file')} in folders for ${groups.map((g) => g.l).join(', ')}. Download all as a zip to keep the folders.` });
      ctx.statement({ title: 'App icon statement', lines: groups.map((g) => ({ label: g.l, value: `${plural(g.n.length, 'file')}, ${formatBytes(g.n.reduce((s, f) => s + f.size, 0))}` })), total: { label: 'FILES', value: String(files.length) }, note: took(t0) });
      announce('App icons ready.');
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });

  root.append(h('style', null, CSS), ...[imageStyles()].filter(Boolean) as Node[], queue.el,
    h('div', { class: 'panel stack' },
      h('fieldset', { class: 'row', style: 'border:0;padding:0;margin:0' }, h('legend', { class: 'label', style: 'margin-bottom:4px' }, 'Platforms'), ios, mac, android),
      h('div', { class: 'im-opts' }, field('iOS set', iosSet), field('Background (fills transparent areas)', bg), pad),
      h('div', { class: 'stack', style: 'gap:6px' }, h('span', { class: 'label' }, 'Fit'), fitSeg), macShape, transparentAndroid),
    prevPanel, controls.el);
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles.slice(0, 1));
  return () => { bmp?.close(); queue.destroy(); };
}
