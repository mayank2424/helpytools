import type { ToolContext } from '../../kit/types';
import { h, checkbox, segmented } from '../../kit/dom';
import { liveTool, opts, labelled } from '../word-counter/text-ui';
import { dedupeLines } from './logic';

const SAMPLE = `apples
Bananas
apples
cherries
  bananas
dates

cherries
apples
elderberries`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let keep: 'first' | 'last' = 'first';
  const re = () => tool.refresh();
  const ci = checkbox('Ignore case', false, re);
  const edges = checkbox('Ignore spaces at line edges', true, re);
  const collapse = checkbox('Treat repeated spaces as one', false, re);
  const empty = checkbox('Remove empty lines', true, re);
  const keepSeg = segmented('Keep', [{ value: 'first', label: 'Keep first' }, { value: 'last', label: 'Keep last' }], keep, (v) => { keep = v as 'first' | 'last'; re(); });
  const dupList = h('ul', { class: 'mono', style: 'margin:0;padding-left:20px;font-size:14px' });
  const dupWrap = h('details', { class: 'notice' }, h('summary', { style: 'cursor:pointer' }, 'Lines that were repeated'), dupList);
  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    options: opts(labelled('Which copy', keepSeg), ci, edges, collapse, empty),
    outputLabel: 'Unique lines',
    downloadName: () => 'unique-lines.txt',
    compute(text) {
      if (!text) { dupWrap.hidden = true; return { output: '' }; }
      const r = dedupeLines(text, { caseInsensitive: ci.input.checked, ignoreEdges: edges.input.checked, collapseSpaces: collapse.input.checked, removeEmpty: empty.input.checked, keep });
      dupWrap.hidden = r.duplicates.length === 0;
      dupList.replaceChildren(...r.duplicates.slice(0, 200).map((d) => h('li', null, `${d.line.trim() || '(empty line)'}: ${d.count} times`)));
      const parts = [`Removed ${r.removed.toLocaleString('en-US')} duplicate ${r.removed === 1 ? 'line' : 'lines'}`];
      if (r.emptyRemoved) parts.push(`${r.emptyRemoved.toLocaleString('en-US')} empty`);
      return { output: r.lines.join('\n'), status: `${parts.join(' and ')}. ${r.lines.length.toLocaleString('en-US')} lines left.` };
    },
  });
  tool.slot.append(dupWrap);
}
