import type { ToolContext } from '../../kit/types';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { pagePicker, type PagePicker } from '../merge-pdf/shared/selectui';
import { formatRanges } from '../merge-pdf/shared/ranges';
import { keptPages } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let doc: PDFDocumentProxy | null = null;
  let picker: PagePicker | null = null;
  const stage = h('div', { class: 'stack' });
  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a PDF', actionLabel: 'Delete pages',
    async onFiles(files) {
      picker?.destroy(); picker = null; void closePdf(doc); doc = null; stage.replaceChildren();
      if (!files[0]) return;
      doc = await openPdf(files[0], files[0].name);
      picker = await pagePicker(doc, { label: 'Pages to delete', initial: 'none', onChange: (p) => { shell.go.textContent = p.length ? `Delete ${plural(p.length, 'page')}` : 'Delete pages'; } });
      stage.append(picker.el);
    },
    validate: () => {
      if (!picker || !doc) return null;
      if (picker.error()) return picker.error();
      const n = picker.pages().length;
      if (!n) return 'Select at least one page to delete.';
      if (n >= doc.numPages) return 'A PDF needs at least one page. Leave at least one page unselected.';
      return null;
    },
    async run(files, job) {
      const f = files[0];
      const removed = picker!.pages();
      const keep = keptPages(doc!.numPages, removed);
      const bytes = await f.arrayBuffer();
      const out = await runJob<ArrayBuffer>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { bytes, name: f.name, items: keep.map((page) => ({ page })) }, { signal: job.signal, onProgress: job.progress, transfer: [bytes] });
      const file = makeFile(out, renameExt(f.name, 'pdf', '-trimmed'), 'application/pdf');
      ctx.emitResult({ files: [file], summary: `Deleted ${plural(removed.length, 'page')}. ${plural(keep.length, 'page')} left.` });
      ctx.statement({ title: 'Delete statement', lines: [{ label: 'File', value: f.name }, { label: 'Removed', value: formatRanges(removed) }, { label: 'Size before', value: formatBytes(f.size) }, { label: 'Size after', value: formatBytes(file.size) }], total: { label: 'PAGES LEFT', value: String(keep.length) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.stage.append(stage);
}
