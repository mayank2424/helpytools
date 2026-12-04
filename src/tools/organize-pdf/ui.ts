import type { ToolContext } from '../../kit/types';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h, button, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, pageSizes, closePdf } from '../merge-pdf/shared/pdfjs';
import { pageGrid, itemsFor, type PageGrid } from '../merge-pdf/shared/pagegrid';
import { normRotation } from '../merge-pdf/shared/geometry';
import { describeChanges } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let doc: PDFDocumentProxy | null = null;
  let grid: PageGrid | null = null;
  const stage = h('div', { class: 'stack' });
  const status = h('p', { class: 'mono muted', style: 'font-size:14px', 'aria-live': 'polite' });
  const paintStatus = () => {
    if (!grid || !doc) return;
    const c = describeChanges(grid.items(), doc.numPages);
    status.textContent = `${plural(grid.items().length, 'page')} · ${c.moved} moved · ${c.rotated} rotated · ${c.removed} removed · ${c.blanks} blank added`;
  };
  const rotateAll = (by: number) => {
    if (!grid) return;
    grid.setItems(grid.items().map((i) => ({ ...i, rotation: normRotation(i.rotation + by) })));
    paintStatus(); announce(`Rotated all pages ${by > 0 ? 'right' : 'left'}.`);
  };
  const reverse = () => { if (!grid) return; grid.setItems([...grid.items()].reverse()); paintStatus(); announce('Reversed the page order.'); };
  const resetAll = () => { if (!grid || !doc) return; grid.setItems(itemsFor(doc.numPages)); paintStatus(); announce('Back to the original order.'); };
  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a PDF', actionLabel: 'Save PDF',
    async onFiles(files) {
      grid?.destroy(); grid = null; void closePdf(doc); doc = null; stage.replaceChildren();
      if (!files[0]) return;
      doc = await openPdf(files[0], files[0].name);
      const sizes = await pageSizes(doc);
      grid = pageGrid({ doc, sizes, mode: 'organize', items: itemsFor(doc.numPages), onChange: paintStatus });
      stage.append(
        h('div', { class: 'row' },
          button('Rotate all left', () => rotateAll(-90), 'ghost', { class: 'btn--sm' }),
          button('Rotate all right', () => rotateAll(90), 'ghost', { class: 'btn--sm' }),
          button('Reverse order', reverse, 'ghost', { class: 'btn--sm' }),
          button('Reset', resetAll, 'ghost', { class: 'btn--sm' })),
        h('p', { class: 'muted', style: 'font-size:14px' }, 'Drag a page to move it. With the keyboard, focus a page and press the arrow keys.'),
        status, grid.el);
      paintStatus();
    },
    async run(files, job) {
      const f = files[0];
      const items = grid!.items().map((i) => ({ page: i.page, rotation: i.rotation }));
      const bytes = await f.arrayBuffer();
      const out = await runJob<ArrayBuffer>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { bytes, name: f.name, items }, { signal: job.signal, onProgress: job.progress, transfer: [bytes] });
      const file = makeFile(out, renameExt(f.name, 'pdf', '-organized'), 'application/pdf');
      const c = describeChanges(items, doc!.numPages);
      ctx.emitResult({ files: [file], summary: `Saved ${plural(items.length, 'page')} in the new order.` });
      ctx.statement({ title: 'Organize statement', lines: [{ label: 'Moved', value: String(c.moved) }, { label: 'Rotated', value: String(c.rotated) }, { label: 'Removed', value: String(c.removed) }, { label: 'Duplicated', value: String(c.duplicates) }, { label: 'Blank added', value: String(c.blanks) }, { label: 'Size', value: formatBytes(file.size) }], total: { label: 'PAGES', value: String(items.length) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.stage.append(stage);
}
