import type { ToolContext } from '../../kit/types';
import { checkbox, segmented, button } from '../../kit/dom';
import { liveTool, opts, labelled } from '../word-counter/text-ui';
import { sortLines, cryptoRandom, type SortMode } from './logic';

const SAMPLE = `file 10.txt
File 2.txt
banana
apple
file 1.txt
Cherry
  date
élan
eagle`;

const MODES: SortMode[] = ['alpha', 'natural', 'length', 'reverse', 'shuffle'];

/** PRESET keys: `mode` (one of MODES, the starting order). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: SortMode = MODES.includes(ctx.preset.mode as SortMode) ? (ctx.preset.mode as SortMode) : 'natural';
  const re = () => tool.refresh();
  const desc = checkbox('Descending (Z to A)', false, re);
  const ci = checkbox('Ignore case', true, re);
  const trim = checkbox('Trim spaces', true, re);
  const empty = checkbox('Remove empty lines', true, re);
  const again = button('Shuffle again', re, 'ghost', { class: 'btn--sm', hidden: mode !== 'shuffle' });
  desc.hidden = mode === 'reverse' || mode === 'shuffle';
  const modeSeg = segmented('Order', [
    { value: 'alpha', label: 'A to Z' }, { value: 'natural', label: 'Natural' }, { value: 'length', label: 'Length' },
    { value: 'reverse', label: 'Reverse' }, { value: 'shuffle', label: 'Shuffle' },
  ], mode, (v) => { mode = v as SortMode; again.hidden = mode !== 'shuffle'; desc.hidden = mode === 'reverse' || mode === 'shuffle'; re(); });
  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    options: opts(labelled('Order', modeSeg), desc, ci, trim, empty, again),
    outputLabel: 'Sorted lines',
    downloadName: () => 'sorted-lines.txt',
    compute(text) {
      if (!text) return { output: '' };
      const lines = sortLines(text, { mode, descending: desc.input.checked, caseInsensitive: ci.input.checked, trim: trim.input.checked, removeEmpty: empty.input.checked, random: cryptoRandom });
      return { output: lines.join('\n'), status: `${lines.length.toLocaleString('en-US')} lines.` };
    },
  });
}
