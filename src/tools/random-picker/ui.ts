import type { ToolContext } from '../../kit/types';
import { h, field, button, input, textarea, checkbox, announce, debounce, copyButton } from '../../kit/dom';
import { parseItems, pick, shuffle, remainingIndexes } from './logic';

const KEY = 'helpytools:everyday:random-picker';
const EXAMPLE = ['Ana', 'Ben', 'Chloe', 'Dev', 'Esha', 'Farid', 'Grace', 'Hiro'].join('\n');

const css = `
.ev-rp__result { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; min-height: 180px; padding: 24px 16px; text-align: center; }
.ev-rp__one { font: 700 clamp(32px, 7vw, 60px)/1.1 var(--mono); letter-spacing: -0.03em; color: var(--amber); overflow-wrap: anywhere; max-width: 100%; }
.ev-rp__many { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; counter-reset: rp; }
.ev-rp__many li { counter-increment: rp; padding: 8px 12px; border: 1.5px solid var(--ink); border-radius: 8px; box-shadow: 0 2px 0 var(--ink); background: var(--card); font: 600 16px/1.2 var(--sans); overflow-wrap: anywhere; }
.ev-rp__many li::before { content: counter(rp) '. '; font: 500 13px/1 var(--mono); color: var(--muted); }
.ev-rp__hist { list-style: none; margin: 0; padding: 0; font-size: 14px; }
.ev-rp__hist li { padding: 6px 0; border-bottom: 1px solid var(--rule); overflow-wrap: anywhere; }
.ev-rp__hist li span { font-family: var(--mono); color: var(--muted); margin-right: 8px; }
.ev-rp__count { width: 120px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let saved = { text: EXAMPLE, count: 1, unique: true };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw.text === 'string') saved = { text: raw.text, count: Number(raw.count) || 1, unique: raw.unique !== false };
  } catch { /* ignore */ }

  let drawn = new Set<number>();
  let history: string[][] = [];
  let lastPick: string[] = [];

  const list = textarea({ rows: 9, placeholder: 'One item per line', style: 'min-height:220px;font-family:var(--sans);font-size:16px' });
  list.value = saved.text;
  const countIn = input({ type: 'number', min: '1', max: '1000', step: '1', inputmode: 'numeric', value: String(saved.count), class: 'input ev-rp__count' });
  const unique = checkbox('No repeats (each item once until you start over)', saved.unique, () => { drawn.clear(); paintInfo(); save(); });
  const info = h('p', { class: 'muted mono', style: 'font-size:13px', 'data-picker-info': '' });

  const pickBtn = button('Pick', () => doPick(), '');
  const shuffleBtn = button('Shuffle whole list', () => doShuffle(), 'ghost');
  const overBtn = button('Start over', () => { drawn.clear(); history = []; lastPick = []; paintResult(); paintInfo(); announce('Started over. Every item is back in.'); }, 'ghost');
  const example = button('Use example list', () => { list.value = EXAMPLE; drawn.clear(); paintInfo(); save(); }, 'ghost', { class: 'btn--sm' });

  const result = h('div', { class: 'panel ev-rp__result', 'aria-live': 'polite', 'data-picker-result': '' }, h('p', { class: 'muted' }, 'Your pick shows here.'));
  const copy = copyButton(() => lastPick.join('\n'), 'Copy result');
  copy.hidden = true;
  const hist = h('ol', { class: 'ev-rp__hist', 'aria-label': 'Earlier picks, newest first' });
  const histPanel = h('div', { class: 'panel stack', hidden: true }, h('h2', { class: 'label' }, 'History'), hist);

  const items = () => parseItems(list.value);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ text: list.value, count: Number(countIn.value) || 1, unique: unique.input.checked })); } catch { /* ignore */ } };

  function paintInfo() {
    const all = items();
    const left = unique.input.checked ? remainingIndexes(all.length, drawn).length : all.length;
    info.textContent = unique.input.checked && drawn.size ? `${all.length} items, ${left} left to draw` : `${all.length} ${all.length === 1 ? 'item' : 'items'}`;
  }

  function paintResult() {
    copy.hidden = !lastPick.length;
    if (!lastPick.length) { result.replaceChildren(h('p', { class: 'muted' }, 'Your pick shows here.')); histPanel.hidden = !history.length; return; }
    result.replaceChildren(lastPick.length === 1
      ? h('p', { class: 'ev-rp__one' }, lastPick[0])
      : h('ol', { class: 'ev-rp__many' }, lastPick.map((s) => h('li', null, s))));
    hist.replaceChildren(...history.slice().reverse().slice(0, 30).map((p, i) => h('li', null, h('span', null, `#${history.length - i}`), p.join(', '))));
    histPanel.hidden = !history.length;
  }

  function doPick() {
    const all = items();
    const n = Number(countIn.value);
    try {
      if (!all.length) throw new Error('Add at least one item, one per line.');
      if (!Number.isInteger(n) || n < 1) throw new Error('Pick at least 1 item.');
      let chosen: string[];
      if (unique.input.checked) {
        const pool = remainingIndexes(all.length, drawn);
        if (!pool.length) throw new Error('Every item has been drawn. Press Start over to put them all back.');
        const idx = pick(pool, n, true);
        idx.forEach((i) => drawn.add(i));
        chosen = idx.map((i) => all[i]);
      } else {
        chosen = pick(all, n, false);
      }
      ctx.error(null);
      lastPick = chosen; history.push(chosen);
      paintResult(); paintInfo(); save();
      announce(`Picked ${chosen.join(', ')}.`);
    } catch (e) {
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }

  function doShuffle() {
    const all = items();
    if (!all.length) { ctx.error('Add at least one item, one per line.'); return; }
    ctx.error(null);
    lastPick = shuffle(all);
    paintResult();
    announce(`Shuffled ${all.length} items.`);
  }

  const onEdit = debounce(() => { drawn.clear(); paintInfo(); save(); }, 200);
  list.addEventListener('input', onEdit);
  countIn.addEventListener('input', save);

  root.append(
    h('style', null, css),
    h('div', { class: 'split' },
      h('div', { class: 'panel stack' },
        field('Items, one per line', list),
        h('div', { class: 'row', style: 'justify-content:space-between' }, info, example),
        h('div', { class: 'toolbar' }, field('How many to pick', countIn)),
        unique,
      ),
      h('div', { class: 'stack' },
        result,
        h('div', { class: 'row' }, pickBtn, shuffleBtn, overBtn, copy),
        histPanel,
      ),
    ),
  );
  paintInfo();
}
