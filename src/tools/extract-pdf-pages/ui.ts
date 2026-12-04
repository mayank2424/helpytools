import type { ToolContext } from '../../kit/types';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { pagePicker, type PagePicker } from '../merge-pdf/shared/selectui';
import { formatRanges } from '../merge-pdf/shared/ranges';
import { extractName } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let doc: PDFDocumentProxy | null = null;
  let picker: PagePicker | null = null;
  const stage = h('div', { class: 'stack' });
  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a PDF', actionLabel: 'Extract pages',
    async onFiles(files) {
      picker?.destroy(); picker = null; void closePdf(doc); doc = null; stage.replaceChildren();
      if (!files[0]) return;
      doc = await openPdf(files[0], files[0].name);
      picker = await pagePicker(doc, { label: 'Pages to extract', initial: 'none', onChange: (p) => { shell.go.textContent = p.length ? `Extract ${plural(p.length, 'page')}` : 'Extract pages'; } });
      stage.append(picker.el);
    },
    validate: () => picker?.error() || (picker && !picker.pages().length ? 'Select at least one page to extract.' : null),
    async run(files, job) {
      const f = files[0];
      const pages = picker!.pages();
      const bytes = await f.arrayBuffer();
      const out = await runJob<ArrayBuffer>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { bytes, name: f.name, items: pages.map((page) => ({ page })) }, { signal: job.signal, onProgress: job.progress, transfer: [bytes] });
      const file = makeFile(out, extractName(f.name, pages), 'application/pdf');
      ctx.emitResult({ files: [file], summary: `Extracted ${plural(pages.length, 'page')} into a new PDF.` });
      ctx.statement({ title: 'Extract statement', lines: [{ label: 'From', value: f.name }, { label: 'Pages', value: formatRanges(pages) }, { label: 'Size out', value: formatBytes(file.size) }], total: { label: 'PAGES', value: String(pages.length) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.stage.append(stage);
}
