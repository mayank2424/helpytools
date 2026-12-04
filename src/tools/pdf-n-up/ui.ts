import type { ToolContext } from '../../kit/types';
import { h, field, select, checkbox, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { MM } from '../merge-pdf/shared/geometry';
import { sheetPlan, type Layout } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let pages = 0, landscape = false;
  const layoutSel = select([{ value: '2', label: '2 pages per sheet' }, { value: '4', label: '4 pages per sheet' }, { value: '6', label: '6 pages per sheet' }, { value: '9', label: '9 pages per sheet' }, { value: 'booklet', label: 'Booklet (fold and staple)' }], '2');
  const paperSel = select([{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'US Letter' }, { value: 'same', label: 'Same as the original' }], 'a4');
  const marginSel = select([{ value: '0', label: 'None' }, { value: '6', label: 'Small (6 mm)' }, { value: '12', label: 'Large (12 mm)' }], '6');
  const borders = checkbox('Draw a thin border around each page');
  const info = h('p', { class: 'mono muted', style: 'font-size:14px', 'aria-live': 'polite' });
  const paint = () => {
    if (!pages) { info.textContent = ''; return; }
    const p = sheetPlan(layoutSel.value as Layout, pages, landscape);
    info.textContent = layoutSel.value === 'booklet'
      ? `${plural(p.sheets.length / 2, 'sheet')} printed on both sides (${plural(p.sheets.length, 'side')}). ${p.sheets.flatMap((s) => s.cells).filter((c) => c === 0).length} blank pages added.`
      : `${plural(p.sheets.length, 'sheet')} from ${plural(pages, 'page')}.`;
  };
  layoutSel.addEventListener('change', paint);
  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a PDF', actionLabel: 'Make layout',
    async onFiles(files) {
      pages = 0;
      if (files[0]) {
        const d = await openPdf(files[0], files[0].name);
        pages = d.numPages;
        const vp = (await d.getPage(1)).getViewport({ scale: 1 });
        landscape = vp.width > vp.height;
        void closePdf(d);
        announce(`${plural(pages, 'page')}.`);
      }
      paint();
    },
    async run(files, job) {
      const f = files[0];
      const bytes = await f.arrayBuffer();
      const layout = layoutSel.value as Layout;
      const out = await runJob<ArrayBuffer>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { bytes, name: f.name, layout, paper: paperSel.value, borders: borders.input.checked, margin: Number(marginSel.value) * MM },
        { signal: job.signal, onProgress: job.progress, transfer: [bytes] });
      const file = makeFile(out, renameExt(f.name, 'pdf', layout === 'booklet' ? '-booklet' : `-${layout}up`), 'application/pdf');
      const sides = sheetPlan(layout, pages, landscape).sheets.length;
      ctx.emitResult({ files: [file], summary: layout === 'booklet' ? `Booklet ready: ${plural(sides, 'side')}. Print double-sided, flip on the short edge.` : `${plural(sides, 'sheet')} with ${layout} pages each.` });
      ctx.statement({ title: layout === 'booklet' ? 'Booklet statement' : 'N-up statement', lines: [{ label: 'File', value: f.name }, { label: 'Layout', value: layoutSel.selectedOptions[0].text }, { label: 'Paper', value: paperSel.selectedOptions[0].text }, { label: 'Pages in', value: String(pages) }, { label: 'Size', value: formatBytes(file.size) }], total: { label: layout === 'booklet' ? 'SIDES' : 'SHEETS', value: String(sides) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.options.append(h('div', { class: 'panel stack' }, h('div', { class: 'grid-3' }, field('Layout', layoutSel), field('Sheet size', paperSel), field('Margin', marginSel)), borders, info));
}
