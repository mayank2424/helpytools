import type { ToolContext } from '../../kit/types';
import { h, button, announce } from '../../kit/dom';
import { JobAborted } from '../../kit/job';
import { makeFile } from '../../kit/files';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { pageParas } from '../merge-pdf/shared/text';
import { comparePages, report } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const view = h('div', { class: 'stack', hidden: true });
  const order = h('p', { class: 'muted', style: 'font-size:14px' });
  const swap = button('Swap old and new', () => { const f = shell.files(); if (f.length === 2) { shell.setFiles([f[1], f[0]]); paintOrder(); } }, 'ghost', { class: 'btn--sm' });
  const paintOrder = () => {
    const f = shell.files();
    order.textContent = f.length === 2 ? `Old: ${f[0].name}. New: ${f[1].name}.` : f.length < 2 ? 'Add the second PDF.' : 'Compare works on two PDFs. Remove the extra ones.';
    swap.disabled = f.length !== 2;
  };
  const shell = pdfShell({
    root, ctx, multiple: true, dropLabel: 'Drop the two PDFs to compare', dropHint: 'Old version first, then the new one. Nothing is uploaded.', actionLabel: 'Compare',
    async onFiles(_f, added) {
      view.hidden = true; paintOrder();
      for (const f of added) await closePdf(await openPdf(f, f.name));
    },
    validate: (f) => (f.length !== 2 ? 'Choose exactly two PDFs: the old version and the new one.' : null),
    async run(files, job) {
      const texts: string[][] = [];
      for (const [k, f] of files.entries()) {
        const doc = await openPdf(f, f.name);
        try {
          const pages: string[] = [];
          for (let i = 1; i <= doc.numPages; i++) {
            if (job.signal.aborted) throw new JobAborted();
            job.progress((k + i / doc.numPages) / 2, `Reading ${f.name}`);
            pages.push((await pageParas(doc, i)).map((p) => p.text).join('\n\n'));
          }
          texts.push(pages);
        } finally { void closePdf(doc); }
      }
      const diffs = comparePages(texts[0], texts[1]);
      const changed = diffs.filter((d) => d.status !== 'same');
      const added = diffs.reduce((n, d) => n + d.added, 0), removed = diffs.reduce((n, d) => n + d.removed, 0);
      view.replaceChildren(
        h('div', { class: 'stat-row' }, h('div', { class: 'stat' }, h('b', null, String(changed.length)), h('span', null, 'Pages changed')), h('div', { class: 'stat' }, h('b', null, String(added)), h('span', null, 'Words added')), h('div', { class: 'stat' }, h('b', null, String(removed)), h('span', null, 'Words removed'))),
        changed.length ? h('div', { class: 'stack', 'aria-label': 'Changes by page' }, changed.map((d) => h('section', { class: 'panel stack' },
          h('h3', { class: 'pdfx-page-h' }, `Page ${d.page}: ${d.status === 'added' ? 'only in the new file' : d.status === 'removed' ? 'only in the old file' : `${d.added} added, ${d.removed} removed`}`),
          h('div', { class: 'pdfx-diff' }, d.parts.map((p) => (p.added ? h('ins', null, p.value) : p.removed ? h('del', null, p.value) : p.value)))))) : h('p', { class: 'notice notice--ok' }, 'No text differences. The two PDFs have the same text on every page.'));
      view.hidden = false;
      const rep = makeFile(report(files[0].name, files[1].name, diffs), 'pdf-comparison.txt', 'text/plain');
      ctx.emitResult({ files: [rep], summary: changed.length ? `${changed.length} of ${diffs.length} pages differ.` : 'The text is identical.' });
      ctx.statement({ title: 'Comparison', lines: [{ label: 'Old', value: files[0].name }, { label: 'New', value: files[1].name }, { label: 'Words added', value: String(added) }, { label: 'Words removed', value: String(removed) }], total: { label: 'PAGES CHANGED', value: String(changed.length) }, note: tookNote(job.elapsed()) });
      announce(changed.length ? `${changed.length} pages changed.` : 'No differences.');
    },
  });
  shell.options.append(h('div', { class: 'row' }, order, swap));
  shell.stage.append(view);
  paintOrder();
}
