import type { ToolContext } from '../../kit/types';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h, input, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile } from '../../kit/files';
import { formatBytes, plural } from '../../kit/format';
import { pdfShell, tookNote } from './shared/shell';
import { openPdf, LazyThumbs, closePdf } from './shared/pdfjs';
import { sortable, moveItem } from './shared/sortable';
import { planMerge, mergedName } from './logic';

interface Entry { key: string; file: File; doc: PDFDocumentProxy; pages: number; range: string }
const STRIP_MAX = 12;
let seq = 0;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let entries: Entry[] = [];
  const thumbs = new LazyThumbs(64);
  const listEl = h('ol', { class: 'pdfx-files', 'aria-label': 'PDFs in merge order' });
  const help = h('p', { class: 'muted', style: 'font-size:14px' }, 'Drag a file to move it, or focus its handle and use the arrow keys. Leave Pages empty to use every page.');
  const totalEl = h('p', { class: 'mono muted', style: 'font-size:14px', 'aria-live': 'polite' });

  const shell = pdfShell({
    root, ctx, multiple: true, hideList: true,
    dropLabel: 'Drop PDFs to merge', dropHint: 'or click to choose several. Nothing is uploaded.',
    actionLabel: 'Merge PDFs',
    async onFiles(files, added) {
      // Open newly added files; drop removed ones.
      const keep = entries.filter((e) => files.includes(e.file));
      const problems: string[] = [];
      for (const f of added) {
        try {
          const doc = await openPdf(f, f.name);
          keep.push({ key: `f${++seq}`, file: f, doc, pages: doc.numPages, range: '' });
        } catch (e) { problems.push(e instanceof Error ? e.message : String(e)); }
      }
      entries = keep;
      paint();
      if (problems.length) {
        shell.setFiles(entries.map((x) => x.file));
        ctx.error(problems.join(' '));
      } else if (added.length) announce(`Added ${plural(added.length, 'file')}. ${plural(entries.length, 'file')} to merge.`);
    },
    validate() {
      if (entries.length < 1) return 'Add at least one PDF.';
      const plan = planMerge(entries.map((e) => ({ name: e.file.name, pageCount: e.pages, range: e.range })));
      return plan.error || null;
    },
    async run(_files, job) {
      const plan = planMerge(entries.map((e) => ({ name: e.file.name, pageCount: e.pages, range: e.range })));
      const files = await Promise.all(plan.parts.map(async (p) => ({ name: entries[p.index].file.name, bytes: await entries[p.index].file.arrayBuffer(), pages: p.pages })));
      const out = await runJob<ArrayBuffer>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), { files },
        { signal: job.signal, onProgress: (p, l) => job.progress(p, l), transfer: files.map((f) => f.bytes) });
      const file = makeFile(out, mergedName(entries.map((e) => e.file.name)), 'application/pdf');
      const inSize = entries.reduce((n, e) => n + e.file.size, 0);
      ctx.emitResult({ files: [file], summary: `Merged ${plural(entries.length, 'file')} into one PDF with ${plural(plan.total, 'page')}.` });
      ctx.statement({
        title: 'Merge statement',
        lines: [...entries.slice(0, 6).map((e, i) => ({ label: `${i + 1}. ${e.file.name}`, value: plural(plan.parts[i].pages.length, 'page') })),
          ...(entries.length > 6 ? [{ label: `and ${entries.length - 6} more`, value: '' }] : []),
          { label: 'Size in', value: formatBytes(inSize) }, { label: 'Size out', value: formatBytes(file.size) }],
        total: { label: 'PAGES', value: String(plan.total) },
        note: tookNote(job.elapsed()),
      });
    },
  });
  shell.options.append(help, listEl, totalEl);

  const remove = (key: string) => {
    const e = entries.find((x) => x.key === key);
    if (!e) return;
    void closePdf(e.doc);
    entries = entries.filter((x) => x.key !== key);
    shell.setFiles(entries.map((x) => x.file));
    paint();
    announce(`Removed ${e.file.name}.`);
  };
  const move = (key: string, by: number) => {
    const i = entries.findIndex((x) => x.key === key);
    const to = i + by;
    if (to < 0 || to >= entries.length) return;
    entries = moveItem(entries, i, to);
    shell.setFiles(entries.map((x) => x.file));
    paint();
    announce(`${entries[to].file.name} moved to position ${to + 1} of ${entries.length}.`);
    requestAnimationFrame(() => listEl.querySelector<HTMLElement>(`[data-key="${entries[to].key}"] [data-move="${by < 0 ? 'up' : 'down'}"]`)?.focus());
  };

  const rows = new Map<string, HTMLElement>();
  function row(e: Entry): HTMLElement {
    const existing = rows.get(e.key);
    if (existing) return existing;
    const strip = h('div', { class: 'pdfx-strip', 'aria-hidden': 'true' });
    for (let p = 1; p <= Math.min(e.pages, STRIP_MAX); p++) {
      const c = h('canvas');
      strip.append(h('div', { class: 'pdfx-sheet' }, c));
      thumbs.observe(c, e.doc, p);
    }
    if (e.pages > STRIP_MAX) strip.append(h('span', { class: 'pdfx-strip__more' }, `+${e.pages - STRIP_MAX} more`));
    const range = input({ value: e.range, placeholder: `All ${e.pages}`, inputmode: 'text', autocomplete: 'off', style: 'max-width:200px' });
    range.addEventListener('input', () => { e.range = range.value; paintTotal(); });
    const rid = `mr-${e.key}`;
    range.id = rid;
    const el = h('li', { class: 'pdfx-file', dataset: { key: e.key } },
      h('div', { class: 'pdfx-file__head' },
        h('button', { type: 'button', class: 'pdfx-tool pdfx-handle', 'data-drag-handle': '', style: 'width:44px', 'aria-label': `Move ${e.file.name}. Use the arrow keys.` }, '⠿'),
        h('span', { class: 'pdfx-file__pos', 'data-pos': '' }),
        h('span', { class: 'pdfx-file__name', title: e.file.name }, e.file.name),
        h('span', { class: 'pdfx-file__meta' }, `${plural(e.pages, 'page')} · ${formatBytes(e.file.size)}`),
        h('span', { class: 'pdfx-file__btns' },
          h('button', { type: 'button', class: 'pdfx-tool', 'data-move': 'up', 'aria-label': `Move ${e.file.name} up`, onclick: () => move(e.key, -1) }, '↑'),
          h('button', { type: 'button', class: 'pdfx-tool', 'data-move': 'down', 'aria-label': `Move ${e.file.name} down`, onclick: () => move(e.key, 1) }, '↓'),
          h('button', { type: 'button', class: 'pdfx-tool', 'aria-label': `Remove ${e.file.name}`, onclick: () => remove(e.key) }, '×'))),
      strip,
      h('div', { class: 'row', style: 'gap:8px' }, h('label', { for: rid, class: 'label' }, 'Pages'), range));
    rows.set(e.key, el);
    return el;
  }

  function paintTotal() {
    const plan = planMerge(entries.map((e) => ({ name: e.file.name, pageCount: e.pages, range: e.range })));
    totalEl.textContent = plan.error ? plan.error : `${plural(entries.length, 'file')}, ${plural(plan.total, 'page')} in the merged PDF.`;
  }

  function paint() {
    const keep = new Set(entries.map((e) => e.key));
    for (const [k, el] of rows) if (!keep.has(k)) { el.remove(); rows.delete(k); }
    entries.forEach((e, i) => {
      const el = row(e);
      el.querySelector('[data-pos]')!.textContent = `${i + 1}.`;
      (el.querySelector('[data-move="up"]') as HTMLButtonElement).disabled = i === 0;
      (el.querySelector('[data-move="down"]') as HTMLButtonElement).disabled = i === entries.length - 1;
      if (listEl.children[i] !== el) listEl.insertBefore(el, listEl.children[i] || null);
    });
    paintTotal();
  }

  sortable({
    container: listEl,
    describe: (k) => entries.find((e) => e.key === k)?.file.name || 'File',
    onReorder: (keys) => { const by = new Map(entries.map((e) => [e.key, e])); entries = keys.map((k) => by.get(k)!); shell.setFiles(entries.map((x) => x.file)); paint(); },
  });

  return () => { thumbs.destroy(); entries.forEach((e) => void closePdf(e.doc)); };
}
