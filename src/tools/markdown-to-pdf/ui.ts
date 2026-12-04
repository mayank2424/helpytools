import type { ToolContext } from '../../kit/types';
import { h, button, field, select, checkbox, segmented, progress, announce } from '../../kit/dom';
import { formatBytes } from '../../kit/format';
import { renameExt } from '../../kit/files';
import { runJob, isAbort } from '../../kit/job';
import { liveTool, opts, labelled, readTextFile } from '../word-counter/text-ui';
import { MD_SAMPLE } from '../markdown-to-html/ui';
import type { PdfIn, PdfOut } from './worker';

const SAMPLE = `${MD_SAMPLE}
## Notes in other scripts

Café, Ångström, naïve. Привет, мир. Καλημέρα. Tiếng Việt.

---

1. Check the forecast
2. Charge the phone
   - Pack the cable
   - And the power bank
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let paper: PdfIn['paper'] = 'a4';
  let fileName = 'document.md';
  let ctrl: AbortController | null = null;
  const paperSeg = segmented('Paper', [{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'Letter' }], paper, (v) => { paper = v as PdfIn['paper']; });
  const margin = select([{ value: 'normal', label: 'Normal (20 mm)' }, { value: 'narrow', label: 'Narrow (13 mm)' }, { value: 'wide', label: 'Wide (25 mm)' }], 'normal');
  const size = select([{ value: '10', label: '10 pt' }, { value: '11', label: '11 pt' }, { value: '12', label: '12 pt' }], '11');
  const nums = checkbox('Page numbers', true);
  const prog = progress();
  const go = button('Make PDF', () => void make([{ md: tool.input.value, name: fileName }]), '');
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });

  const settings = (): Omit<PdfIn, 'markdown' | 'name'> => ({ paper, margin: margin.value as PdfIn['margin'], size: Number(size.value), pageNumbers: nums.input.checked });

  async function make(docs: { md: string; name: string }[]) {
    docs = docs.filter((d) => d.md.trim());
    if (!docs.length) { ctx.error('There is no Markdown to convert yet. Paste some, open a .md file or press Try an example.'); return; }
    ctx.reset();
    ctrl = new AbortController();
    go.disabled = true; cancel.hidden = false;
    const t0 = performance.now();
    try {
      const files: File[] = [];
      let pages = 0;
      let skipped = 0;
      for (let i = 0; i < docs.length; i++) {
        const out = await runJob<PdfOut>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
          { markdown: docs[i].md, name: docs[i].name, ...settings() } satisfies PdfIn,
          { signal: ctrl.signal, onProgress: (p, l) => prog.set((i + p) / docs.length, docs.length > 1 ? `${l || 'Working'} (${i + 1} of ${docs.length})` : l) });
        files.push(new File([out.bytes], renameExt(docs[i].name, 'pdf'), { type: 'application/pdf' }));
        pages += out.pages; skipped += out.skippedImages;
      }
      ctx.emitResult({ files, summary: `${files.length === 1 ? 'Your PDF is' : `${files.length} PDFs are`} ready: ${pages} ${pages === 1 ? 'page' : 'pages'}.` });
      ctx.statement({
        title: 'Markdown to PDF',
        lines: [
          ...files.slice(0, 6).map((f) => ({ label: f.name, value: formatBytes(f.size) })),
          { label: 'Paper', value: paper === 'a4' ? 'A4' : 'Letter' },
          { label: 'Pages', value: String(pages) },
          ...(skipped ? [{ label: 'Images skipped', value: String(skipped) }] : []),
        ],
        total: { label: 'PDF', value: `${files.length} ${files.length === 1 ? 'file' : 'files'}` },
        note: `Typeset on this device in ${((performance.now() - t0) / 1000).toFixed(1)} s.${skipped ? ' Images from other websites are not fetched.' : ''}`,
      });
      announce('PDF ready.');
    } catch (e) {
      if (!isAbort(e)) ctx.error(`The PDF could not be made: ${e instanceof Error ? e.message : String(e)}`);
    } finally { prog.hide(); go.disabled = false; cancel.hidden = true; }
  }

  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    accept: ['.md', '.markdown', '.txt', 'text/markdown', 'text/plain'],
    output: 'none',
    split: false,
    inputLabel: 'Markdown',
    placeholder: 'Paste Markdown here, or drop .md files.',
    options: opts(labelled('Paper', paperSeg), field('Margins', margin), field('Text size', size), nums),
    multiple: true,
    onSample: () => { fileName = 'weekend-trip.md'; },
    onFile: (f) => { fileName = f.name; },
    async onFiles(files) {
      if (files.length < 2) return;
      try {
        const docs = await Promise.all(files.map(async (f) => ({ md: await readTextFile(f), name: f.name })));
        await make(docs);
      } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
    },
    compute(text) { go.disabled = !text.trim(); return {}; },
  });
  tool.slot.append(h('div', { class: 'row' }, go, cancel), prog.el);
  tool.refresh();
}
