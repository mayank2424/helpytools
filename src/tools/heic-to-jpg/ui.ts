import type { ToolContext } from '../../kit/types';
import { h, field, segmented, select } from '../../kit/dom';
import { imageQueue, imageStyles, runControls, runPipeline, finishBatch, valueRange, isAbort } from '../convert-image/client';
import { FORMAT_INFO } from '../convert-image/formats';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let format: 'jpeg' | 'png' = 'jpeg';
  let quality = 90;
  let exifMode = 'keep';
  const queue = imageQueue({
    ctx, accept: ctx.meta.accepts!, label: 'Drop HEIC photos here', hint: 'or click to choose. iPhone photos convert right here, nothing is uploaded.',
    wrongType: 'This tool opens HEIC and HEIF photos. For other formats use Convert images.',
    onChange: (f) => controls.setEnabled(f.length > 0),
  });
  const fmt = segmented('Output format', [{ value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG' }], format, (v) => { format = v as 'jpeg' | 'png'; paint(); });
  const q = valueRange('JPG quality', 50, 100, 1, quality, (v) => (quality = v));
  const exif = select([{ value: 'keep', label: 'Keep all' }, { value: 'nogps', label: 'Keep without location' }, { value: 'drop', label: 'Remove all' }], exifMode, (v) => (exifMode = v));
  const exifField = field('Camera data (EXIF)', exif, 'Date, camera and lens, and where the photo was taken.');
  const paint = () => { q.hidden = format !== 'jpeg'; exifField.hidden = format !== 'jpeg'; };
  const controls = runControls('Convert to JPG', async (signal, prog) => {
    ctx.reset();
    const inputs = [...queue.files];
    const t0 = performance.now();
    try {
      prog.set(0, 'Loading the HEIC decoder');
      const { results, errors } = await runPipeline(inputs, {
        ops: [], out: format, encode: { quality, optimize: true },
        keepExif: format === 'jpeg' && exifMode !== 'drop', dropGps: exifMode === 'nogps',
      }, { signal, onProgress: (p, l) => prog.set(p, l) });
      for (const r of results) if (r.ok && r.inFormat !== 'heic') { r.ok = false; r.error = `${r.name} is not a HEIC photo. Use Convert images for other formats.`; }
      finishBatch(ctx, { title: 'HEIC statement', results, inputs, errors, files: [], t0,
        summary: () => `Converted ${results.filter((r) => r.ok).length} of ${inputs.length} HEIC ${inputs.length === 1 ? 'photo' : 'photos'} to ${FORMAT_INFO[format].label}.`,
        note: format === 'jpeg' ? (exifMode === 'keep' ? 'EXIF kept.' : exifMode === 'nogps' ? 'EXIF kept, location removed.' : 'EXIF removed.') : undefined });
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });
  fmt.addEventListener('click', () => { controls.go.textContent = `Convert to ${FORMAT_INFO[format].label}`; });
  root.append(...[imageStyles()].filter(Boolean) as Node[], queue.el,
    h('div', { class: 'panel stack' }, h('div', { class: 'stack', style: 'gap:6px' }, h('span', { class: 'label' }, 'Output format'), fmt), h('div', { class: 'im-opts' }, q, exifField)),
    controls.el);
  paint();
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => queue.destroy();
}
