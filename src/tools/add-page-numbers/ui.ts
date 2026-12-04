import type { ToolContext } from '../../kit/types';
import { h, field, select, input, checkbox } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { MM, type Anchor } from '../merge-pdf/shared/geometry';
import { FORMATS, numberLabel, type NumberFormat } from './logic';

export const ANCHORS: { value: Anchor; label: string }[] = [
  { value: 'bottom-center', label: 'Bottom centre' }, { value: 'bottom-right', label: 'Bottom right' }, { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-center', label: 'Top centre' }, { value: 'top-right', label: 'Top right' }, { value: 'top-left', label: 'Top left' },
];

export function mount(root: HTMLElement, ctx: ToolContext) {
  const fmtSel = select(FORMATS, 'page-n-of');
  const posSel = select(ANCHORS, 'bottom-center');
  const startIn = input({ type: 'number', min: '0', step: '1', value: '1', inputmode: 'numeric' });
  const sizeIn = input({ type: 'number', min: '6', max: '48', step: '1', value: '11', inputmode: 'numeric' });
  const marginIn = input({ type: 'number', min: '3', max: '50', step: '1', value: '12', inputmode: 'numeric' });
  const skip = checkbox('Skip the first page (cover)');
  const preview = h('p', { class: 'mono muted', style: 'font-size:14px', 'aria-live': 'polite' });
  const paint = () => { preview.textContent = `Preview: ${numberLabel(fmtSel.value as NumberFormat, Number(startIn.value) || 1, 9)}`; };
  [fmtSel, startIn].forEach((e) => e.addEventListener('input', paint));
  fmtSel.addEventListener('change', paint);
  const pageCounts = new Map<File, number>();

  const shell = pdfShell({
    root, ctx, multiple: true, dropLabel: 'Drop PDFs to number', dropHint: 'One or many. Nothing is uploaded.', actionLabel: 'Add page numbers',
    async onFiles(files, added) {
      for (const f of added) { const d = await openPdf(f, f.name); pageCounts.set(f, d.numPages); void closePdf(d); }
      for (const k of pageCounts.keys()) if (!files.includes(k)) pageCounts.delete(k);
    },
    validate() {
      const s = Number(sizeIn.value), m = Number(marginIn.value), st = Number(startIn.value);
      if (!(s >= 6 && s <= 48)) return 'Font size must be between 6 and 48.';
      if (!(m >= 3 && m <= 50)) return 'Margin must be between 3 and 50 mm.';
      if (!Number.isInteger(st) || st < 0) return 'The start number must be a whole number, 0 or more.';
      return null;
    },
    async run(files, job) {
      const inputs = await Promise.all(files.map(async (f) => ({ name: f.name, bytes: await f.arrayBuffer() })));
      const out = await runJob<ArrayBuffer[]>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), {
        files: inputs, fmt: fmtSel.value, anchor: posSel.value, start: Number(startIn.value), skipFirst: skip.input.checked, size: Number(sizeIn.value), margin: Number(marginIn.value) * MM,
      }, { signal: job.signal, onProgress: job.progress, transfer: inputs.map((i) => i.bytes) });
      const results = out.map((b, i) => makeFile(b, renameExt(files[i].name, 'pdf', '-numbered'), 'application/pdf'));
      const pages = files.reduce((n, f) => n + (pageCounts.get(f) || 0), 0);
      ctx.emitResult({ files: results, summary: `Numbered ${plural(pages, 'page')} in ${plural(files.length, 'file')}.` });
      ctx.statement({ title: 'Numbering statement', lines: [{ label: 'Files', value: String(files.length) }, { label: 'Format', value: fmtSel.selectedOptions[0].text }, { label: 'Position', value: posSel.selectedOptions[0].text }, { label: 'Size out', value: formatBytes(results.reduce((n, r) => n + r.size, 0)) }], total: { label: 'PAGES', value: String(pages) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.options.append(h('div', { class: 'panel stack' },
    h('div', { class: 'grid-3' }, field('Format', fmtSel), field('Position', posSel), field('Start at', startIn), field('Font size (pt)', sizeIn), field('Distance from edge (mm)', marginIn)),
    skip, preview));
  paint();
}
