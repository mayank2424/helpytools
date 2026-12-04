import type { ToolContext } from '../../kit/types';
import { h, segmented, copyButton, announce, button } from '../../kit/dom';
import { runJob, isAbort } from '../../kit/job';
import { downloadFile } from '../../kit/download';
import { makeFile, baseName } from '../../kit/files';
import { imageQueue, imageStyles, loadBitmap, bitmapPixels, valueRange } from '../convert-image/client';
import { hex, rgbText, hslText, isLight, exportAs, type Swatch } from './logic';

const CSS = `
.pl-strip { display: flex; height: 56px; border-radius: 8px; overflow: hidden; border: 1px solid var(--rule); }
.pl-strip span { display: block; height: 100%; }
.pl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); gap: 12px; list-style: none; margin: 0; padding: 0; }
.pl-sw { border: 1px solid var(--rule); border-radius: 8px; overflow: hidden; background: var(--card); }
.pl-sw__chip { height: 72px; display: flex; align-items: flex-end; justify-content: space-between; padding: 8px 10px; font: 600 13px/1 var(--mono); }
.pl-sw__rows { display: flex; flex-direction: column; gap: 4px; padding: 8px 10px 10px; }
.pl-sw__row { display: flex; align-items: center; justify-content: space-between; gap: 6px; font: 400 12.5px/1.2 var(--mono); }
.pl-sw__row .btn { min-height: 32px; padding: 0 8px; font-size: 12px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let count = 6;
  let kind: 'css' | 'tailwind' | 'json' | 'scss' = 'css';
  let pixels: Uint8ClampedArray | null = null;
  let swatches: Swatch[] = [];
  let fileName = 'palette';
  let ctrl: AbortController | null = null;
  const imgSlot = h('div');
  const out = h('div', { class: 'stack', 'aria-live': 'polite' });
  const code = h('pre', { class: 'out', tabindex: '0', 'aria-label': 'Palette code' });
  const exportBox = h('div', { class: 'stack', hidden: true });
  const paintCode = () => { code.textContent = exportAs(kind, swatches); };

  const run = async () => {
    if (!pixels) return;
    ctrl?.abort(); ctrl = new AbortController();
    try {
      swatches = await runJob<Swatch[]>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), { data: pixels.slice(), k: count }, { signal: ctrl.signal });
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); return; }
    const row = (label: string, v: string) => h('div', { class: 'pl-sw__row' }, h('span', null, v), copyButton(() => v, `Copy ${label}`));
    out.replaceChildren(
      h('div', { class: 'pl-strip', role: 'img', 'aria-label': `Palette strip of ${swatches.length} colours` }, swatches.map((s) => h('span', { style: `background:${hex(s.rgb)};flex:${Math.max(s.share, 0.02)}` }))),
      h('ul', { class: 'pl-grid', 'aria-label': 'Colours' }, swatches.map((s) => h('li', { class: 'pl-sw' },
        h('div', { class: 'pl-sw__chip', style: `background:${hex(s.rgb)};color:${isLight(s.rgb) ? '#1B1A17' : '#FBF9F4'}` }, h('span', null, hex(s.rgb).toUpperCase()), h('span', null, `${Math.round(s.share * 100)}%`)),
        h('div', { class: 'pl-sw__rows' }, row('HEX', hex(s.rgb)), row('RGB', rgbText(s.rgb)), row('HSL', hslText(s.rgb)))))));
    exportBox.hidden = false;
    paintCode();
    announce(`Found ${swatches.length} colours.`);
  };

  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, multiple: false, label: 'Drop an image for its colours',
    onChange: (f) => { if (!f.length) { pixels = null; out.replaceChildren(); imgSlot.replaceChildren(); exportBox.hidden = true; } },
    onSelect: async (f) => {
      ctx.error(null);
      try {
        const img = await loadBitmap(f, { max: 800 });
        const s = Math.min(1, 240 / Math.max(img.width, img.height));
        pixels = bitmapPixels(img.bitmap, Math.max(1, Math.round(img.width * s)), Math.max(1, Math.round(img.height * s))).data;
        img.bitmap.close();
        fileName = baseName(f.name);
        await run();
      } catch (e) { pixels = null; out.replaceChildren(); ctx.error(e instanceof Error ? e.message : String(e)); }
    } });
  const countRange = valueRange('Colours', 2, 12, 1, count, (v) => { count = v; void run(); });
  const kindSeg = segmented('Export as', [{ value: 'css', label: 'CSS variables' }, { value: 'tailwind', label: 'Tailwind' }, { value: 'scss', label: 'SCSS' }, { value: 'json', label: 'JSON' }], kind, (v) => { kind = v as typeof kind; paintCode(); });
  exportBox.append(h('div', { class: 'stack', style: 'gap:6px' }, h('span', { class: 'label' }, 'Export as'), kindSeg),
    h('div', { class: 'code-out' }, code, copyButton(() => code.textContent || '')),
    h('div', { class: 'row' }, button('Download file', () => {
      const ext = kind === 'css' ? 'css' : kind === 'scss' ? 'scss' : kind === 'json' ? 'json' : 'js';
      downloadFile(makeFile(code.textContent || '', `${fileName}-palette.${ext}`));
    }, 'ghost', { class: 'btn--sm' })));
  root.append(h('style', null, CSS), ...[imageStyles()].filter(Boolean) as Node[], queue.el, h('div', { class: 'panel' }, h('div', { class: 'im-opts' }, countRange)), imgSlot, out, exportBox);
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles.slice(0, 1));
  return () => { ctrl?.abort(); queue.destroy(); };
}
