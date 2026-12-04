import type { ToolContext } from '../../kit/types';
import { h, field, input, checkbox } from '../../kit/dom';
import { liveTool, opts } from '../word-counter/text-ui';
import { findMatches, replaceAll } from './logic';

const SAMPLE = `Order 2024-03-15: 3 apples, 2 pears.
Order 2024-04-02: 5 apples.
Order 2024-04-28: 1 apple, 4 plums.
Contact: sales@example.com, help@example.com`;

const CSS = `
.fr__preview { max-height: 360px; }
.fr__preview mark { background: var(--amber-soft); color: var(--ink); border-bottom: 2px solid var(--amber); border-radius: 2px; padding: 0 1px; }
.fr__opts .field { flex: 1 1 220px; }
`;

const PREVIEW_CHARS = 200_000;
const PREVIEW_MARKS = 2000;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const findIn = input({ type: 'text', placeholder: 'Text to find', spellcheck: 'false', autocomplete: 'off' });
  const repIn = input({ type: 'text', placeholder: 'Replace with (leave empty to delete)', spellcheck: 'false', autocomplete: 'off' });
  const re = () => tool.refresh();
  const rx = checkbox('Regular expression', false, re);
  const cs = checkbox('Match case', false, re);
  const ww = checkbox('Whole words', false, re);
  findIn.addEventListener('input', re);
  repIn.addEventListener('input', re);
  const count = h('p', { class: 'big-num', style: 'font-size:32px', 'aria-hidden': 'true' }, '0');
  const preview = h('div', { class: 'out fr__preview', role: 'region', 'aria-label': 'Matches highlighted in your text', tabindex: '0' });
  const previewNote = h('p', { class: 'muted', style: 'font-size:13px' });
  const optsEl = opts(field('Find', findIn), field('Replace with', repIn), rx, cs, ww);
  optsEl.classList.add('fr__opts');

  const paintPreview = (text: string, marks: { index: number; length: number }[]) => {
    const limit = Math.min(text.length, PREVIEW_CHARS);
    const frag = document.createDocumentFragment();
    let at = 0;
    let shown = 0;
    for (const m of marks) {
      if (m.index >= limit || shown >= PREVIEW_MARKS) break;
      frag.append(text.slice(at, m.index), h('mark', null, text.slice(m.index, m.index + m.length)));
      at = m.index + m.length; shown++;
    }
    frag.append(text.slice(at, limit));
    preview.replaceChildren(frag);
    previewNote.textContent = limit < text.length || shown < marks.length ? `The preview shows the first ${shown.toLocaleString('en-US')} matches. The result below includes all of them.` : '';
  };

  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    options: optsEl,
    outputLabel: 'Result',
    downloadName: () => 'replaced.txt',
    onFile: () => findIn.focus(),
    onSample: () => { findIn.value = '(\\d{4})-(\\d{2})-(\\d{2})'; repIn.value = '$3/$2/$1'; rx.input.checked = true; },
    compute(text) {
      const find = findIn.value;
      const o = { regex: rx.input.checked, caseSensitive: cs.input.checked, wholeWord: ww.input.checked };
      if (!find) { count.textContent = '0'; paintPreview(text, []); return { output: text, status: text ? 'Type something to find.' : '' }; }
      try {
        const f = findMatches(text, find, o);
        const r = replaceAll(text, find, repIn.value, o);
        count.textContent = f.total.toLocaleString('en-US') + (f.capped ? '+' : '');
        paintPreview(text, f.matches);
        return { output: r.text, status: `${f.total.toLocaleString('en-US')}${f.capped ? '+' : ''} ${f.total === 1 ? 'match' : 'matches'}${repIn.value || find ? `, ${r.count.toLocaleString('en-US')} replaced` : ''}.` };
      } catch (e) {
        count.textContent = '0';
        paintPreview(text, []);
        return { output: text, error: e instanceof Error ? e.message : String(e) };
      }
    },
  });
  tool.slot.prepend(h('style', null, CSS), h('div', { class: 'row', style: 'align-items:baseline;gap:10px' }, count, h('span', { class: 'label' }, 'Matches')),
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Matches in your text'), preview, previewNote));
  findIn.value = '';
}
