import type { ToolContext } from '../../kit/types';
import { h, field, select, segmented, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { formatBytes, plural } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { mupdfGate, mupdfWasm, mupdfReady, MUPDF_NAME, MUPDF_MB } from '../merge-pdf/shared/mupdf';
import { DPI_CHOICES } from './logic';
import type { Input, Output } from './worker';

const HINTS = {
  vector: 'Text stays text and drawings stay sharp. Photos are converted pixel by pixel, and gradients become grey images. Links are kept; bookmarks and form fields are not.',
  raster: 'Each page becomes one grey image at the chosen dpi. Works for any PDF, but text is no longer selectable or searchable.',
};

export function mount(root: HTMLElement, ctx: ToolContext) {
  const gate = mupdfGate();
  root.append(gate.el);
  let mode: 'vector' | 'raster' = 'vector';
  const hint = h('p', { class: 'muted', style: 'font-size:14px;margin:0' }, HINTS.vector);
  const dpi = select(DPI_CHOICES.map((d) => ({ value: String(d), label: `${d} dpi` })), '150');
  const dpiField = field('Resolution', dpi, 'Also used for any page that cannot be kept as text.');
  const seg = segmented('Method', [{ value: 'vector', label: 'Keep text' }, { value: 'raster', label: 'Rasterise pages' }], mode, (v) => {
    mode = v as typeof mode; hint.textContent = HINTS[mode];
    dpiField.querySelector('p')!.textContent = mode === 'raster' ? 'Higher is sharper and bigger.' : 'Also used for any page that cannot be kept as text.';
  });
  const notes = h('div', { class: 'stack', style: 'gap:6px' });

  const shell = pdfShell({
    root, ctx, multiple: true, dropLabel: 'Drop PDFs to make grayscale', dropHint: 'One or many. Nothing is uploaded.', actionLabel: 'Convert to grayscale',
    async onFiles(_f, added) { notes.replaceChildren(); for (const f of added) await closePdf(await openPdf(f, f.name)); },
    validate: () => (mupdfReady() ? null : `Download ${MUPDF_NAME} first with the button above (about ${MUPDF_MB} MB, once).`),
    async run(files, job) {
      notes.replaceChildren();
      const outs: File[] = [];
      let pages = 0, rasterised = 0, shadings = 0;
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const bytes = await f.arrayBuffer();
        const wasm = mupdfWasm();
        const r = await runJob<Output>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
          { wasm, name: f.name, bytes, mode, dpi: Number(dpi.value) } satisfies Input,
          { signal: job.signal, transfer: [wasm, bytes], onProgress: (p, label) => job.progress((i + p) / files.length, label) });
        outs.push(makeFile(r.bytes, renameExt(f.name, 'pdf', '-grayscale'), 'application/pdf'));
        pages += r.pages; rasterised += r.rasterised; shadings += r.shadings;
        if (mode === 'vector' && r.rasterised) notes.append(h('p', { class: 'notice', style: 'margin:0' }, `${f.name}: ${plural(r.rasterised, 'page')} could not be kept as text, so ${r.rasterised === 1 ? 'it was' : 'they were'} rasterised at ${dpi.value} dpi. Text on ${r.rasterised === 1 ? 'that page' : 'those pages'} is not selectable.`));
      }
      ctx.emitResult({ files: outs, summary: `${plural(outs.length, 'file')} in grayscale, ${plural(pages, 'page')}.` });
      ctx.statement({
        title: 'Grayscale statement',
        lines: [
          { label: 'Method', value: mode === 'vector' ? 'kept text' : `rasterised, ${dpi.value} dpi` },
          { label: 'Pages', value: String(pages) },
          ...(mode === 'vector' ? [{ label: 'Rasterised pages', value: String(rasterised) }, { label: 'Gradients as images', value: String(shadings) }] : []),
          { label: 'Size out', value: formatBytes(outs.reduce((n, f) => n + f.size, 0)) },
        ],
        total: { label: 'FILES', value: String(outs.length) },
        note: tookNote(job.elapsed()),
      });
      announce('Converted to grayscale.');
    },
  });
  shell.options.append(h('div', { class: 'panel stack' }, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Method'), seg), hint, dpiField));
  shell.stage.append(notes);
}
