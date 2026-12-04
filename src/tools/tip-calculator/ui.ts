import type { ToolContext } from '../../kit/types';
import { h, field, input, select, segmented, button, announce, debounce, copyButton } from '../../kit/dom';
import { EV_MONEY_CSS } from '../loan-calculator/ui';
import { money, parseMoney } from '../loan-calculator/money';
import { tipSplit, type Rounding, type TipResult } from './logic';

const KEY = 'helpytools:everyday:tip-calculator';
const PRESETS = ['10', '12', '15', '18', '20', '25'];

export function mount(root: HTMLElement, ctx: ToolContext) {
  let s = { pct: '15', symbol: '$', rounding: 'none' as Rounding };
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') s = { ...s, ...v }; } catch { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };

  const bill = input({ type: 'text', inputmode: 'decimal', value: '84.50', autocomplete: 'off', 'data-tip-bill': '' });
  const pct = input({ type: 'text', inputmode: 'decimal', value: s.pct, autocomplete: 'off', 'data-tip-pct': '' });
  const presetSeg = segmented('Tip presets', PRESETS.map((p) => ({ value: p, label: `${p}%` })), PRESETS.includes(s.pct) ? s.pct : '', (v) => { pct.value = v; render(); });
  const people = input({ type: 'number', inputmode: 'numeric', min: '1', max: '100', step: '1', value: '1', 'data-tip-people': '' });
  const minus = button('−', () => { people.value = String(Math.max(1, (Number(people.value) || 1) - 1)); render(); }, 'ghost', { 'aria-label': 'One person fewer', class: 'btn--icon' });
  const plus = button('+', () => { people.value = String(Math.min(100, (Number(people.value) || 0) + 1)); render(); }, 'ghost', { 'aria-label': 'One person more', class: 'btn--icon' });
  const rounding = select([{ value: 'none', label: 'No rounding' }, { value: 'tip', label: 'Round the tip up to a whole amount' }, { value: 'person', label: 'Round each share up to a whole amount' }], s.rounding, (v) => { s.rounding = v as Rounding; render(); });
  const symbol = input({ type: 'text', value: s.symbol, maxlength: '4', autocomplete: 'off' });

  const bigNum = h('span', { class: 'big-num', 'data-tip-per': '' });
  const perLabel = h('span', { class: 'ev-mn__per' });
  const stats = h('div', { class: 'stat-row' });
  const note = h('p', { class: 'muted', style: 'font-size:14px' });
  let last: TipResult | null = null;
  let billV = 0, pctV = 0, peopleV = 1;
  const fm = (x: number) => money(x, s.symbol);
  const copy = copyButton(() => last ? `Bill ${fm(billV)}, tip ${fm(last.tip)} (${last.effectivePct}%), total ${fm(last.total)}${peopleV > 1 ? `, ${fm(last.perPerson)} each for ${peopleV}` : ''}` : '', 'Copy');
  const stmt = button('Print statement', () => {
    if (!last) return;
    ctx.statement({
      title: 'Tip statement',
      lines: [{ label: 'Bill', value: fm(billV) }, { label: `Tip ${last.effectivePct}%`, value: fm(last.tip) }, { label: 'Total', value: fm(last.total) }, { label: 'People', value: String(peopleV) }],
      total: { label: peopleV > 1 ? 'EACH PAYS' : 'TOTAL', value: fm(peopleV > 1 ? last.perPerson : last.total) },
      note: last.centLess ? `${last.centLess} of ${peopleV} pay one cent less so the total is exact.` : undefined,
    });
  }, 'ghost', { class: 'btn--sm' });
  const out = h('div', { class: 'panel ev-mn__out', 'aria-live': 'polite' }, h('div', { class: 'ev-mn__big' }, bigNum, perLabel), stats, note, h('div', { class: 'row' }, copy, stmt));
  const stat = (label: string, value: string, key: string) => h('div', { class: 'stat' }, h('b', { 'data-tip-stat': key }, value), h('span', null, label));

  function render() {
    s.pct = pct.value; s.symbol = symbol.value; save();
    presetSeg.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(PRESETS[i] === pct.value.trim())));
    const b = parseMoney(bill.value), p = parseMoney(pct.value), n = Number(people.value);
    if (b === null || b < 0) { ctx.error('Type the bill amount as a number, for example 84.50.'); out.hidden = true; return; }
    if (p === null || p < 0 || p > 100) { ctx.error('Type a tip percentage between 0 and 100.'); out.hidden = true; return; }
    if (!Number.isInteger(n) || n < 1 || n > 100) { ctx.error('Split between 1 and 100 people, as a whole number.'); out.hidden = true; return; }
    ctx.error(null); out.hidden = false;
    billV = b; pctV = p; peopleV = n;
    const r = tipSplit(b, p, n, s.rounding);
    last = r;
    bigNum.textContent = fm(n > 1 ? r.perPerson : r.total);
    perLabel.textContent = n > 1 ? `each, for ${n} people` : 'total to pay';
    stats.replaceChildren(stat('Tip', fm(r.tip), 'tip'), stat('Total', fm(r.total), 'total'), stat('Tip each', fm(r.tipPerPerson), 'tip-each'), stat('Tip rate', `${r.effectivePct}%`, 'rate'));
    note.textContent = [
      r.centLess ? `The total does not split evenly to the cent: ${n - r.centLess} pay ${fm(r.perPerson)} and ${r.centLess} pay ${fm(r.perPerson - 0.01)}.` : '',
      s.rounding !== 'none' && r.effectivePct !== pctV ? `Rounding makes the tip ${r.effectivePct}% instead of ${pctV}%.` : '',
    ].filter(Boolean).join(' ');
    say();
  }
  const say = debounce(() => { if (last) announce(`${bigNum.textContent} ${perLabel.textContent}. Tip ${fm(last.tip)}.`); }, 900);
  const onInput = debounce(render, 80);
  for (const el of [bill, pct, people, symbol]) el.addEventListener('input', onInput);

  root.append(h('style', null, EV_MONEY_CSS + '.ev-tip__people { display: flex; gap: 8px; align-items: center; } .ev-tip__people .input { text-align: center; font-family: var(--mono); }'),
    h('div', { class: 'panel stack' },
      h('div', { class: 'ev-mn__grid' }, field('Bill amount', bill), field('Tip %', pct),
        h('div', { class: 'field' }, h('label', { for: people.id || (people.id = 'ev-tip-people') }, 'People'), h('div', { class: 'ev-tip__people' }, minus, people, plus))),
      h('div', { class: 'ev-mn__seg' }, h('span', { class: 'label' }, 'Quick tip'), presetSeg),
      h('div', { class: 'ev-mn__grid' }, field('Rounding', rounding), field('Currency symbol', symbol))),
    out);
  render();
}
