import type { ToolContext } from '../../kit/types';
import { h, field, select, checkbox, input, segmented } from '../../kit/dom';
import { imageQueue, imageStyles, runControls, runPipeline, finishBatch, valueRange, isAbort } from '../convert-image/client';
import { FORMAT_INFO, LOSSY, type OutFormat } from '../convert-image/formats';
import type { Op } from '../convert-image/image.worker';
import { SOCIAL_PRESETS, presetById, parseDim, type ResizeSpec } from './logic';

type Mode = 'pixels' | 'percent' | 'long' | 'preset';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: Mode = 'pixels';
  let percent = 50;
  let out: OutFormat | 'same' = 'same';
  let quality = 85;
  let method: 'lanczos3' | 'mitchell' | 'catrom' | 'triangle' = 'lanczos3';
  let fit: 'cover' | 'contain' = 'cover';
  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, label: 'Drop images to resize', onChange: (f) => { controls.setEnabled(f.length > 0); } });

  const w = input({ type: 'number', inputmode: 'numeric', min: '1', max: '20000', placeholder: 'Auto', value: '1200' });
  const hgt = input({ type: 'number', inputmode: 'numeric', min: '1', max: '20000', placeholder: 'Auto' });
  const keep = checkbox('Keep aspect ratio', true);
  const pct = valueRange('Scale', 1, 400, 1, percent, (v) => (percent = v), '%');
  const long = input({ type: 'number', inputmode: 'numeric', min: '1', max: '20000', value: '1600' });
  const preset = select(SOCIAL_PRESETS.map((p) => ({ value: p.id, label: p.label })), SOCIAL_PRESETS[0].id);
  const fitSeg = segmented('How to fit', [{ value: 'cover', label: 'Crop to fill' }, { value: 'contain', label: 'Fit inside' }], fit, (v) => (fit = v as 'cover' | 'contain'));
  const noEnlarge = checkbox('Never make an image larger', false);
  const fmt = select([{ value: 'same', label: 'Keep format' }, ...(['jpeg', 'png', 'webp', 'avif'] as OutFormat[]).map((f) => ({ value: f, label: FORMAT_INFO[f].label }))], 'same', (v) => { out = v as OutFormat; paint(); });
  const q = valueRange('Quality', 1, 100, 1, quality, (v) => (quality = v));
  const meth = select([{ value: 'lanczos3', label: 'Lanczos3 (sharpest)' }, { value: 'mitchell', label: 'Mitchell (smooth)' }, { value: 'catrom', label: 'Catmull-Rom' }, { value: 'triangle', label: 'Bilinear (fastest)' }], method, (v) => (method = v as typeof method));

  const panes: Record<Mode, HTMLElement> = {
    pixels: h('div', { class: 'stack' }, h('div', { class: 'im-opts' }, field('Width (px)', w), field('Height (px)', hgt)), keep),
    percent: h('div', { class: 'stack' }, pct),
    long: h('div', { class: 'im-opts' }, field('Longest side (px)', long, 'Width or height, whichever is bigger.')),
    preset: h('div', { class: 'stack' }, field('Size', preset), h('div', { class: 'stack', style: 'gap:6px' }, h('span', { class: 'label' }, 'Fit'), fitSeg)),
  };
  const modeSeg = segmented('Resize by', [{ value: 'pixels', label: 'Pixels' }, { value: 'percent', label: 'Percent' }, { value: 'long', label: 'Longest side' }, { value: 'preset', label: 'Social sizes' }], mode, (v) => { mode = v as Mode; paint(); });
  const paint = () => {
    (Object.keys(panes) as Mode[]).forEach((k) => (panes[k].hidden = k !== mode));
    const f = out === 'same' ? null : out;
    q.hidden = !!f && !LOSSY.includes(f);
  };

  const spec = (): ResizeSpec | string => {
    if (mode === 'pixels') {
      const W = parseDim(w.value), H = parseDim(hgt.value);
      if (!W && !H) return 'Enter a width, a height, or both.';
      return { mode: 'exact', width: W || undefined, height: H || undefined, keepRatio: keep.input.checked };
    }
    if (mode === 'percent') return { mode: 'percent', percent };
    if (mode === 'long') { const L = parseDim(long.value); return L ? { mode: 'long', long: L } : 'Enter the longest side in pixels.'; }
    const p = presetById(preset.value);
    return { mode: fit, width: p.width, height: p.height };
  };

  const controls = runControls('Resize', async (signal, prog) => {
    ctx.reset();
    const s = spec();
    if (typeof s === 'string') { ctx.error(s); return; }
    const inputs = [...queue.files];
    const t0 = performance.now();
    try {
      prog.set(0, 'Reading files');
      const ops: Op[] = [{ t: 'resize', spec: s, noEnlarge: noEnlarge.input.checked, method }];
      const { results, errors } = await runPipeline(inputs, { ops, out, encode: { quality, optimize: true } }, { signal, onProgress: (p, l) => prog.set(p, l) });
      finishBatch(ctx, { title: 'Resize statement', results, inputs, errors, files: [], t0,
        summary: () => `Resized ${results.filter((r) => r.ok).length} of ${inputs.length}.`,
        lineNote: (r) => `${r.inWidth}×${r.inHeight} to ${r.width}×${r.height}` });
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });

  root.append(...[imageStyles()].filter(Boolean) as Node[], queue.el,
    h('div', { class: 'panel stack' }, h('div', { class: 'stack', style: 'gap:6px' }, h('span', { class: 'label' }, 'Resize by'), modeSeg), ...Object.values(panes), noEnlarge,
      h('div', { class: 'im-opts' }, field('Output format', fmt), q, field('Resampling', meth))),
    controls.el);
  paint();
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => queue.destroy();
}
