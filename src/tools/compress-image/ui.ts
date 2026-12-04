import type { ToolContext } from '../../kit/types';
import { h, field, select, checkbox, announce } from '../../kit/dom';
import { formatBytes, sizeChange } from '../../kit/format';
import { imageQueue, imageStyles, runControls, runPipeline, resultFiles, sizeStatement, reportFailures, valueRange, beforeAfter, previewUrl, took, isAbort } from '../convert-image/client';
import { FORMAT_INFO, type OutFormat } from '../convert-image/formats';
import type { PipeResult } from '../convert-image/image.worker';
import { pngColors, savingsSummary, MAX_SIDES } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let quality = 75;
  let out: OutFormat | 'smaller' = 'smaller';
  let maxSide = 0;
  let last: { inputs: File[]; outputs: Map<string, { file: File; result: PipeResult }> } | null = null;
  const compareSlot = h('div', { class: 'stack' });
  const urls: string[] = [];
  const revoke = () => { urls.splice(0).forEach((u) => URL.revokeObjectURL(u)); };

  const showCompare = async (file: File) => {
    revoke();
    const o = last?.outputs.get(file.name);
    if (!o || !last?.inputs.includes(file)) { compareSlot.replaceChildren(); return; }
    const before = await previewUrl(file, 2048).catch(() => '');
    const after = URL.createObjectURL(o.file);
    urls.push(before, after);
    compareSlot.replaceChildren(
      h('h3', { style: 'font-size:17px' }, `Before and after: ${file.name}`),
      h('p', { class: 'muted mono', style: 'font-size:13px' }, o.result.keptOriginal
        ? `${formatBytes(file.size)}. Kept as it was: the compressed file was not smaller.`
        : `${formatBytes(file.size)} to ${formatBytes(o.file.size)} (${sizeChange(file.size, o.file.size)})`),
      beforeAfter(before, after, ['Original', 'Compressed'], file.name),
    );
  };

  const queue = imageQueue({
    ctx, accept: ctx.meta.accepts!, label: 'Drop images to compress',
    onChange: (f) => { controls.setEnabled(f.length > 0); if (!f.length) { compareSlot.replaceChildren(); revoke(); } },
    onSelect: (f) => { if (last) void showCompare(f); },
  });
  const fmt = select([{ value: 'smaller', label: 'Keep format' }, ...(['jpeg', 'webp', 'avif', 'png'] as OutFormat[]).map((f) => ({ value: f, label: FORMAT_INFO[f].label }))], out, (v) => { out = v as OutFormat; paint(); });
  const q = valueRange('Quality', 1, 100, 1, quality, (v) => (quality = v), '', 'Lower is smaller. 70 to 80 suits most photos.');
  const max = select(MAX_SIDES.map((s) => ({ value: String(s), label: s ? `${s} px` : 'Keep size' })), '0', (v) => (maxSide = Number(v)));
  const exif = checkbox('Keep camera data (EXIF) in JPG output', false);
  const note = h('p', { class: 'muted', style: 'font-size:14px' });
  const paint = () => {
    note.textContent = out === 'png' ? 'For PNG, quality sets the colour budget: below 100 the image is reduced to at most 256 colours.'
      : out === 'avif' ? 'AVIF is the smallest, but takes a few seconds per photo.'
      : out === 'smaller' ? 'Each file keeps its format. HEIC becomes JPG, BMP and TIFF become PNG.' : '';
    note.hidden = !note.textContent;
  };

  const controls = runControls('Compress', async (signal, prog) => {
    ctx.reset(); revoke(); compareSlot.replaceChildren();
    const inputs = [...queue.files];
    const t0 = performance.now();
    try {
      prog.set(0, 'Reading files');
      const { results, errors } = await runPipeline(inputs, {
        ops: maxSide ? [{ t: 'resize', spec: { mode: 'long', long: maxSide }, noEnlarge: true }] : [],
        out, skipLarger: true, keepExif: exif.input.checked,
        encode: { quality, colors: pngColors(quality), optimize: true },
      }, { signal, onProgress: (p, l) => prog.set(p, l) });
      reportFailures(ctx, results, errors);
      const ok = results.filter((r) => r.ok);
      if (!ok.length) return;
      const files = resultFiles(ok);
      const byName = new Map(inputs.map((f) => [f.name, f]));
      last = { inputs, outputs: new Map(ok.map((r, i) => [r.name, { file: files[i], result: r }])) };
      const rows = ok.map((r, i) => ({ name: files[i].name, before: byName.get(r.name)!.size, after: files[i].size, note: r.keptOriginal ? 'kept, not smaller' : undefined }));
      const summary = savingsSummary(ok.map((r, i) => ({ before: rows[i].before, after: rows[i].after, kept: !!r.keptOriginal })));
      const st = sizeStatement(rows);
      ctx.emitResult({ files, summary });
      ctx.statement({ title: 'Compression statement', lines: st.lines, total: st.total, note: `Quality ${quality}${maxSide ? `, max ${maxSide} px` : ''}. ${took(t0)}` });
      announce(summary);
      const sel = inputs[queue.selected] && last.outputs.has(inputs[queue.selected].name) ? inputs[queue.selected] : inputs.find((f) => last!.outputs.has(f.name));
      if (sel) await showCompare(sel);
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });

  const opts = h('div', { class: 'panel stack' }, h('div', { class: 'im-opts' }, field('Output format', fmt), q, field('Longest side at most', max)), exif, note);
  root.append(...[imageStyles()].filter(Boolean) as Node[], queue.el, opts, controls.el, compareSlot);
  paint();
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => { revoke(); queue.destroy(); };
}
