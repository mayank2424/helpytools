import type { ToolContext } from '../../kit/types';
import { h, checkbox, segmented } from '../../kit/dom';
import { makeFile, renameExt } from '../../kit/files';
import { liveTool, opts, labelled, readTextFile } from '../word-counter/text-ui';
import { renderMarkdown, standalonePage, titleOf, PROSE_CSS } from './render';

export const MD_SAMPLE = `# Weekend trip plan

A short plan for **two days** in the hills. Links like [the trail map](https://example.com/map) stay clickable.

## Packing list

- [x] Rain jacket
- [x] Water bottle
- [ ] Trail snacks
- [ ] Spare socks

## Schedule

| Day | Morning | Afternoon |
| :-- | :------ | --------: |
| Sat | Drive up | Lake walk |
| Sun | Summit trail | Drive home |

> Leave early: the car park fills up by 9 am.

\`\`\`text
Start: 07:00
Distance: 14 km
\`\`\`
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let view: 'html' | 'preview' = 'html';
  let seq = 0;
  let fileName = 'document.md';
  const re = () => tool.refresh();
  const full = checkbox('Full standalone page', false, re);
  const ids = checkbox('Heading ids', true, re);
  const breaks = checkbox('Line breaks become <br>', false, re);
  const preview = h('div', { class: 'md-prose panel', role: 'region', 'aria-label': 'Rendered preview', hidden: true });
  const viewSeg = segmented('Show', [{ value: 'html', label: 'HTML' }, { value: 'preview', label: 'Preview' }], view, (v) => {
    view = v as typeof view;
    preview.hidden = view !== 'preview';
    tool.output!.closest('.field')!.toggleAttribute('hidden', view === 'preview');
  });

  const convert = async (md: string, name: string) => {
    const body = await renderMarkdown(md, { headingIds: ids.input.checked, breaks: breaks.input.checked });
    return full.input.checked ? standalonePage(titleOf(md, name.replace(/\.[^.]+$/, '')), body) : body;
  };

  const tool = liveTool(root, ctx, {
    sample: MD_SAMPLE,
    accept: ['.md', '.markdown', '.txt', 'text/markdown', 'text/plain'],
    placeholder: 'Paste Markdown here, or drop .md files.',
    inputLabel: 'Markdown',
    outputLabel: 'HTML',
    options: opts(full, ids, breaks, labelled('Show', viewSeg)),
    downloadName: () => renameExt(fileName, 'html'),
    downloadMime: 'text/html',
    multiple: true,
    onSample: () => { fileName = 'weekend-trip.md'; },
    onFile: (f) => { fileName = f.name; },
    async onFiles(files) {
      ctx.reset();
      const t0 = performance.now();
      try {
        const outs: File[] = [];
        for (const f of files) {
          const md = await readTextFile(f);
          outs.push(makeFile(await convert(md, f.name), renameExt(f.name, 'html'), 'text/html'));
        }
        ctx.emitResult({ files: outs, summary: `Converted ${outs.length} Markdown ${outs.length === 1 ? 'file' : 'files'} to HTML.` });
        ctx.statement({
          title: 'Markdown to HTML',
          lines: outs.slice(0, 8).map((f, i) => ({ label: files[i].name, value: `${(f.size / 1024).toFixed(1)} KB` })),
          total: { label: 'FILES', value: String(outs.length) },
          note: `${full.input.checked ? 'Standalone pages' : 'HTML fragments'}. Took ${Math.round(performance.now() - t0)} ms.`,
        });
      } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
    },
    compute(text) {
      const my = ++seq;
      if (!text.trim()) { preview.replaceChildren(); return { output: '' }; }
      renderMarkdown(text, { headingIds: ids.input.checked, breaks: breaks.input.checked, blockRemote: true }).then((safe) => {
        if (my !== seq) return;
        preview.innerHTML = safe;
      }).catch(() => undefined);
      convert(text, fileName).then((html) => { if (my === seq) tool.setOutput(html); })
        .catch((e) => { if (my === seq) tool.setStatus(e instanceof Error ? e.message : String(e), true); });
      return {};
    },
  });
  root.prepend(h('style', null, PROSE_CSS));
  tool.slot.append(preview);
}
