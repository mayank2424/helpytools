import type { ToolContext } from '../../kit/types';
import { h, field, input, checkbox } from '../../kit/dom';
import { liveTool, TEXT_ACCEPT, DOCX_ACCEPT } from './text-ui';
import { stats, topKeywords, duration } from './logic';

const SAMPLE = `The quick brown fox jumps over the lazy dog. This sentence uses every letter of the English alphabet, which is why typists and type designers have used it for more than a century.

Writers check word counts for essays, articles and posts. Editors check reading time. Speakers check how long a talk will run before they step on stage.

A good word counter answers all three questions at once, and it never needs to send your words anywhere.`;

const CSS = `
.wc__stats .stat b { font-size: 26px; }
.wc__times { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 12px; }
.wc__time { display: flex; flex-direction: column; gap: 10px; padding: 14px; background: var(--card); border: 1px solid var(--rule); border-radius: 8px; }
.wc__time b { font: 600 22px/1.1 var(--mono); }
.wc__time .field { flex-direction: row; align-items: center; gap: 8px; }
.wc__time .input { width: 96px; min-height: 40px; }
.wc__lead { display: flex; flex-direction: column; gap: 6px; padding: 16px 18px; background: var(--card); border: 2px solid var(--amber); border-radius: 8px; }
.wc__lead b { font: 600 40px/1.05 var(--mono); letter-spacing: -0.02em; overflow-wrap: anywhere; }
.wc__lead span { font: 400 12px/1.2 var(--mono); color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
.wc__bar { display: block; height: 6px; background: var(--amber); border-radius: 3px; min-width: 2px; }
`;

/** Counts a preset can put first, as one big number. */
const LEADS: Record<string, string> = { chars: 'Characters', letters: 'Letters', sentences: 'Sentences', paragraphs: 'Paragraphs', lines: 'Lines', reading: 'Reading time' };

/** PRESET keys: `lead` (chars, letters, sentences, paragraphs, lines or reading: the count shown big above the others). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const lead = typeof ctx.preset.lead === 'string' && Object.hasOwn(LEADS, ctx.preset.lead) ? ctx.preset.lead : '';
  const leadVal = h('b', { 'data-lead-value': '' }, '0');
  const leadEl = h('div', { class: 'wc__lead', 'data-lead': lead, hidden: !lead }, leadVal, h('span', null, LEADS[lead] || ''));
  const read = input({ type: 'number', min: '50', max: '1000', step: '1', value: '238', inputmode: 'numeric' });
  const speak = input({ type: 'number', min: '50', max: '400', step: '1', value: '130', inputmode: 'numeric' });
  const stopBox = checkbox('Leave out common words', true, () => tool.refresh());
  const statRow = h('div', { class: 'stat-row wc__stats', 'aria-label': 'Counts' });
  const readOut = h('b', null, '0 s');
  const speakOut = h('b', null, '0 s');
  const kwBody = h('tbody');
  const kwEmpty = h('p', { class: 'muted' }, 'Your most used words appear here.');
  const kwTable = h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('caption', { class: 'sr-only' }, 'Most used words'),
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Word'), h('th', { scope: 'col' }, 'Times'), h('th', { scope: 'col' }, 'Share'), h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Bar')))),
    kwBody));

  const stat = (label: string, value: number | string) => h('div', { class: 'stat' }, h('b', null, typeof value === 'number' ? value.toLocaleString('en-US') : value), h('span', null, label));
  let lastWords = 0;
  const paintTimes = () => {
    readOut.textContent = duration(lastWords, Number(read.value) || 238);
    speakOut.textContent = duration(lastWords, Number(speak.value) || 130);
    if (lead === 'reading') leadVal.textContent = readOut.textContent;
  };
  read.addEventListener('input', paintTimes);
  speak.addEventListener('input', paintTimes);

  const tool = liveTool(root, ctx, {
    sample: SAMPLE,
    accept: [...TEXT_ACCEPT, ...DOCX_ACCEPT],
    output: 'none',
    split: false,
    placeholder: 'Paste or type your text here, or drop a .txt, .md or .docx file.',
    compute(text) {
      const s = stats(text);
      lastWords = s.words;
      if (lead && lead !== 'reading') {
        const n = lead === 'letters' ? (text.match(/\p{L}/gu) || []).length : lead === 'chars' ? s.chars : s[lead as 'sentences' | 'paragraphs' | 'lines'];
        leadVal.textContent = n.toLocaleString('en-US');
      }
      statRow.replaceChildren(
        stat('Words', s.words), stat('Characters', s.chars), stat('Without spaces', s.charsNoSpaces),
        stat('Sentences', s.sentences), stat('Paragraphs', s.paragraphs), stat('Unique words', s.uniqueWords),
      );
      paintTimes();
      const kws = topKeywords(text, 10, stopBox.input.checked);
      const max = kws[0]?.count || 1;
      kwBody.replaceChildren(...kws.map((k) => h('tr', null, h('td', null, k.word), h('td', { class: 'mono' }, String(k.count)), h('td', { class: 'mono' }, `${k.percent}%`),
        h('td', { style: 'width:40%' }, h('span', { class: 'wc__bar', style: `width:${Math.round((k.count / max) * 100)}%` })))));
      kwEmpty.hidden = kws.length > 0;
      kwTable.hidden = kws.length === 0;
      return { status: s.words ? `${s.words.toLocaleString('en-US')} words, average word length ${s.avgWordLength} letters, ${s.lines.toLocaleString('en-US')} lines.` : '' };
    },
  });
  tool.slot.append(
    h('style', null, CSS),
    leadEl,
    statRow,
    h('div', { class: 'wc__times' },
      h('div', { class: 'wc__time' }, h('span', { class: 'label' }, 'Reading time'), readOut, field('Reading speed, words per minute', read)),
      h('div', { class: 'wc__time' }, h('span', { class: 'label' }, 'Speaking time'), speakOut, field('Speaking speed, words per minute', speak)),
    ),
    h('p', { class: 'muted', style: 'font-size:13px' }, 'Reading time assumes 238 words per minute, the average silent reading rate for English non-fiction (Brysbaert, 2019). Speaking time assumes 130 words per minute.'),
    h('div', { class: 'stack', style: 'gap:8px' }, h('h2', { class: 'label' }, 'Most used words'), stopBox, kwEmpty, kwTable),
  );
  tool.refresh();
}
