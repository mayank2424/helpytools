import type { ToolContext } from '../../kit/types';
import { h, field, select, checkbox, input } from '../../kit/dom';
import { imageQueue, imageStyles, runControls, runPipeline, finishBatch, valueRange, hexRgb, isAbort } from './client';
import { FORMAT_INFO, LOSSY, IMAGE_ACCEPT_SVG, type OutFormat } from './formats';

const OUTS: OutFormat[] = ['jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'ico', 'jxl'];

/** PRESET keys: `to` (one of OUTS, the starting output format), `from` (an input format key of FORMAT_INFO, only names it in the drop label). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let format: OutFormat = OUTS.includes(ctx.preset.to as OutFormat) ? (ctx.preset.to as OutFormat) : 'jpeg';
  const from = typeof ctx.preset.from === 'string' && Object.hasOwn(FORMAT_INFO, ctx.preset.from) ? FORMAT_INFO[ctx.preset.from as keyof typeof FORMAT_INFO].label : '';
  let quality = 85;
  const queue = imageQueue({ ctx, accept: IMAGE_ACCEPT_SVG, label: from ? `Drop ${from} files to convert` : 'Drop images to convert', onChange: (f) => controls.setEnabled(f.length > 0) });
  const fmt = select(OUTS.map((f) => ({ value: f, label: FORMAT_INFO[f].label })), format, (v) => { format = v as OutFormat; paint(); });
  const q = valueRange('Quality', 1, 100, 1, quality, (v) => (quality = v));
  const bg = input({ type: 'color', value: '#ffffff', 'aria-label': 'Background colour' });
  const bgField = field('Background for transparent areas', bg);
  const lossless = checkbox('Lossless', false);
  const exif = checkbox('Keep camera data (EXIF)', false);
  const note = h('p', { class: 'muted', style: 'font-size:14px' });
  const paint = () => {
    const lossy = LOSSY.includes(format);
    q.hidden = !lossy || (lossless.input.checked && format !== 'jpeg');
    lossless.hidden = !['webp', 'avif', 'jxl'].includes(format);
    bgField.hidden = FORMAT_INFO[format].alpha;
    exif.hidden = format !== 'jpeg';
    note.textContent = format === 'gif' ? 'GIF holds at most 256 colours, so photos lose some detail.'
      : format === 'ico' ? 'ICO files hold several sizes, from 16 up to 256 pixels, on a square canvas.'
      : format === 'avif' ? 'AVIF gives the smallest files but takes a few seconds per photo to encode.'
      : format === 'jxl' ? 'JPEG XL opens in Safari 17 and later. Most other browsers cannot show it yet.' : '';
    note.hidden = !note.textContent;
  };
  lossless.input.addEventListener('change', paint);
  const controls = runControls('Convert', async (signal, prog) => {
    ctx.reset();
    const inputs = [...queue.files];
    const t0 = performance.now();
    try {
      prog.set(0, 'Reading files');
      const { results, errors } = await runPipeline(inputs, {
        ops: [], out: format,
        encode: { quality, lossless: lossless.input.checked && !lossless.hidden, background: hexRgb(bg.value), optimize: format === 'png' },
        keepExif: format === 'jpeg' && exif.input.checked,
      }, { signal, onProgress: (p, l) => prog.set(p, l) });
      finishBatch(ctx, { title: 'Conversion statement', results, inputs, errors, files: [], t0,
        summary: () => `Converted ${results.filter((r) => r.ok).length} of ${inputs.length} to ${FORMAT_INFO[format].label}.`,
        lineNote: (r) => `${FORMAT_INFO[r.inFormat!].label} to ${FORMAT_INFO[r.format!].label}`,
      });
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });
  const opts = h('div', { class: 'panel stack' },
    h('div', { class: 'im-opts' }, field('Convert to', fmt), q, bgField),
    h('div', { class: 'row' }, lossless, exif), note);
  root.append(...[imageStyles()].filter(Boolean) as Node[], queue.el, opts, controls.el);
  paint();
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => queue.destroy();
}
