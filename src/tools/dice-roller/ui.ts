import type { ToolContext } from '../../kit/types';
import { h, field, button, input, announce, debounce } from '../../kit/dom';
import { parseNotation, formatNotation, bounds, roll, describeRoll, flipCoin, type RollResult } from './logic';

const KEY = 'helpytools:everyday:dice-roller';
const QUICK = [4, 6, 8, 10, 12, 20, 100];

interface Entry { what: string; total: string; detail: string; at: number }

const css = `
.ev-dr__result { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 24px 16px; text-align: center; min-height: 200px; justify-content: center; }
.ev-dr__total { font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.ev-dr__faces { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; max-width: 560px; }
.ev-dr__faces .key { min-width: 40px; height: 40px; font-size: 15px; }
.ev-dr__faces .ev-dr__sep { align-self: center; font: 500 14px/1 var(--mono); color: var(--muted); padding: 0 2px; }
.ev-dr__detail { font: 400 14px/1.5 var(--mono); color: var(--muted); overflow-wrap: anywhere; }
.ev-dr__quick { display: flex; flex-wrap: wrap; gap: 8px; }
.ev-dr__quick .chip { min-height: 44px; min-width: 56px; justify-content: center; font-family: var(--mono); }
.ev-dr__hint { font: 400 13px/1.4 var(--mono); color: var(--muted); }
.ev-dr__hist td:nth-child(3) { font-family: var(--mono); font-weight: 600; }
.ev-dr__hist td:last-child { font-family: var(--mono); color: var(--muted); font-size: 13px; overflow-wrap: anywhere; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let history: Entry[] = [];
  let notation = '2d6+1';
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && Array.isArray(raw.history)) history = raw.history.filter((e: Entry) => e && typeof e.what === 'string').slice(0, 20);
    if (raw && typeof raw.notation === 'string' && raw.notation.trim()) notation = raw.notation;
  } catch { /* ignore */ }

  const notIn = input({ type: 'text', value: notation, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', inputmode: 'text', style: 'font-family:var(--mono);font-size:18px' });
  const hint = h('p', { class: 'ev-dr__hint', id: 'ev-dr-hint' });
  notIn.setAttribute('aria-describedby', 'ev-dr-hint');
  const rollBtn = button('Roll', () => doRoll(), '');
  const coinBtn = button('Flip a coin', () => doCoin(), 'ghost');
  const quick = h('div', { class: 'ev-dr__quick', role: 'group', 'aria-label': 'Roll one die' }, QUICK.map((s) =>
    h('button', { type: 'button', class: 'chip', 'aria-label': `Roll one ${s} sided die`, onclick: () => { notIn.value = s === 100 ? 'd%' : `d${s}`; doRoll(); } }, s === 100 ? 'd100' : `d${s}`)));

  const totalEl = h('p', { class: 'big-num ev-dr__total', 'data-dice-total': '' }, '?');
  const faces = h('div', { class: 'ev-dr__faces', 'aria-hidden': 'true' });
  const detail = h('p', { class: 'ev-dr__detail', 'data-dice-detail': '' }, 'Press Roll to throw the dice.');
  const result = h('div', { class: 'panel ev-dr__result' }, h('p', { class: 'label', 'data-dice-what': '' }, 'Total'), totalEl, faces, detail);

  const statMin = h('b', null, '');
  const statMax = h('b', null, '');
  const statAvg = h('b', null, '');
  const stat = (b: HTMLElement, label: string) => h('div', { class: 'stat' }, b, h('span', null, label));

  const tbody = h('tbody');
  const histPanel = h('div', { class: 'panel stack' },
    h('div', { class: 'row', style: 'justify-content:space-between' }, h('h2', { class: 'label' }, 'History'),
      button('Clear history', () => { history = []; save(); paintHistory(); announce('History cleared.'); }, 'ghost', { class: 'btn--sm' })),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table ev-dr__hist' },
      h('caption', { class: 'sr-only' }, 'Recent rolls, newest first'),
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Time'), h('th', { scope: 'col' }, 'Roll'), h('th', { scope: 'col' }, 'Result'), h('th', { scope: 'col' }, 'Detail'))),
      tbody)));

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ notation: notIn.value, history })); } catch { /* ignore */ } };

  function paintHint() {
    try {
      const t = parseNotation(notIn.value);
      const b = bounds(t);
      hint.textContent = `${formatNotation(t)}: from ${b.min} to ${b.max}`;
      statMin.textContent = String(b.min); statMax.textContent = String(b.max);
      statAvg.textContent = String(Math.round(b.mean * 100) / 100);
    } catch {
      hint.textContent = 'Examples: 2d6+1, d20, 3d8-2, 4dF, d%';
      statMin.textContent = statMax.textContent = statAvg.textContent = 'n/a';
    }
  }

  function paintHistory() {
    histPanel.hidden = !history.length;
    const fmt = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    tbody.replaceChildren(...history.map((e) => h('tr', null,
      h('td', null, fmt.format(new Date(e.at))), h('td', null, e.what), h('td', null, e.total), h('td', null, e.detail))));
  }

  function push(e: Entry) {
    history.unshift(e);
    history = history.slice(0, 20);
    save(); paintHistory();
  }

  function showFaces(r: RollResult) {
    const nodes: Node[] = [];
    r.groups.forEach((g, gi) => {
      if (gi > 0 || g.sign < 0) nodes.push(h('span', { class: 'ev-dr__sep' }, g.sign < 0 ? '-' : '+'));
      const fudge = g.label.endsWith('F');
      g.rolls.slice(0, 60).forEach((v) => nodes.push(h('span', { class: 'key' }, fudge ? (v > 0 ? '+' : v < 0 ? '-' : '0') : String(v))));
      if (g.rolls.length > 60) nodes.push(h('span', { class: 'ev-dr__sep' }, `and ${g.rolls.length - 60} more`));
    });
    if (r.constant) nodes.push(h('span', { class: 'ev-dr__sep' }, `${r.constant < 0 ? '-' : '+'} ${Math.abs(r.constant)}`));
    faces.replaceChildren(...nodes);
  }

  function doRoll() {
    let terms;
    try { terms = parseNotation(notIn.value); } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); return; }
    ctx.error(null);
    const r = roll(terms);
    result.querySelector('[data-dice-what]')!.textContent = r.notation;
    totalEl.textContent = String(r.total);
    showFaces(r);
    detail.textContent = describeRoll(r);
    push({ what: r.notation, total: String(r.total), detail: describeRoll(r), at: Date.now() });
    paintHint();
    announce(`Rolled ${r.notation}: ${r.total}.`);
  }

  function doCoin() {
    ctx.error(null);
    const side = flipCoin();
    result.querySelector('[data-dice-what]')!.textContent = 'Coin flip';
    totalEl.textContent = side;
    faces.replaceChildren();
    detail.textContent = 'Each side has exactly the same chance.';
    push({ what: 'Coin', total: side, detail: '', at: Date.now() });
    announce(`Coin flip: ${side}.`);
  }

  notIn.addEventListener('input', debounce(() => { paintHint(); save(); }, 120));
  notIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doRoll(); } });

  root.append(
    h('style', null, css),
    h('div', { class: 'split' },
      h('div', { class: 'panel stack' },
        field('Dice notation', notIn), hint,
        h('div', { class: 'row' }, rollBtn, coinBtn),
        h('h2', { class: 'label', style: 'margin-top:6px' }, 'One die'),
        quick,
        h('div', { class: 'stat-row', 'aria-label': 'Possible totals' }, stat(statMin, 'Lowest'), stat(statMax, 'Highest'), stat(statAvg, 'Average')),
      ),
      result,
    ),
    histPanel,
  );
  paintHint();
  paintHistory();
}
