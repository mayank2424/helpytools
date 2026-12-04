import type { ToolContext } from '../../kit/types';
import { h, field, input, select, button, announce, debounce, copyButton } from '../../kit/dom';
import { EV_MONEY_CSS } from '../loan-calculator/ui';
import { money, parseMoney } from '../loan-calculator/money';
import { applyDiscounts, type Discount, type DiscountResult } from './logic';

const KEY = 'helpytools:everyday:discount-calculator';
const MAX = 5;

const css = `
.ev-dc__rows { display: flex; flex-direction: column; gap: 10px; }
.ev-dc__row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 44px; gap: 10px; align-items: end; }
.ev-dc__row .input { font-family: var(--mono); }
.ev-dc__x { width: 44px; height: 44px; border: 1px solid var(--rule-strong); border-radius: 8px; background: transparent; color: var(--muted); font-size: 20px; cursor: pointer; }
.ev-dc__x:hover { color: var(--ink); border-color: var(--ink); }
.ev-dc__steps { list-style: none; margin: 0; padding: 0; font: 400 14px/1.7 var(--mono); color: var(--ink-2); }
.ev-dc__steps li { display: flex; justify-content: space-between; gap: 12px; border-bottom: 1px dashed var(--rule); }
.ev-dc__was { font: 500 18px/1.2 var(--mono); color: var(--muted); text-decoration: line-through; }
`;

interface RowUi { el: HTMLElement; value: HTMLInputElement; kind: HTMLSelectElement }

export function mount(root: HTMLElement, ctx: ToolContext) {
  let symbol = '$';
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v.symbol === 'string') symbol = v.symbol; } catch { /* ignore */ }
  const price = input({ type: 'text', inputmode: 'decimal', value: '120', autocomplete: 'off', 'data-dc-price': '' });
  const tax = input({ type: 'text', inputmode: 'decimal', value: '', placeholder: '0', autocomplete: 'off', 'data-dc-tax': '' });
  const sym = input({ type: 'text', value: symbol, maxlength: '4', autocomplete: 'off' });
  const rowsEl = h('div', { class: 'ev-dc__rows' });
  const rows: RowUi[] = [];
  const addBtn = button('Add another discount', () => { addRow('10', 'pct'); render(); rows[rows.length - 1].value.focus(); }, 'ghost', { class: 'btn--sm' });

  function addRow(v: string, k: 'pct' | 'amount') {
    const value = input({ type: 'text', inputmode: 'decimal', value: v, autocomplete: 'off', 'data-dc-off': '' });
    const kind = select([{ value: 'pct', label: '% off' }, { value: 'amount', label: 'Amount off' }], k, () => render());
    const r: RowUi = { el: h('div', { class: 'ev-dc__row' }), value, kind };
    const n = rows.length + 1;
    const x = h('button', { type: 'button', class: 'ev-dc__x', 'aria-label': `Remove discount ${n}`, onclick: () => { rows.splice(rows.indexOf(r), 1); r.el.remove(); relabel(); render(); } }, '×');
    r.el.append(field(n === 1 ? 'Discount' : `Then discount ${n}`, value), field(`Type of discount ${n}`, kind), x);
    value.addEventListener('input', onInput);
    rows.push(r); rowsEl.append(r.el); relabel();
  }
  function relabel() {
    rows.forEach((r, i) => {
      const labels = r.el.querySelectorAll('label');
      labels[0].textContent = i === 0 ? 'Discount' : `Then discount ${i + 1}`;
      labels[1].textContent = `Type of discount ${i + 1}`;
      (r.el.querySelector('.ev-dc__x') as HTMLElement).setAttribute('aria-label', `Remove discount ${i + 1}`);
      (r.el.querySelector('.ev-dc__x') as HTMLElement).hidden = rows.length === 1;
    });
    addBtn.disabled = rows.length >= MAX;
  }

  const was = h('span', { class: 'ev-dc__was' });
  const bigNum = h('span', { class: 'big-num', 'data-dc-final': '' });
  const stats = h('div', { class: 'stat-row' });
  const steps = h('ul', { class: 'ev-dc__steps', 'aria-label': 'Discounts applied' });
  const note = h('p', { class: 'muted', style: 'font-size:14px' });
  let last: DiscountResult | null = null;
  let priceV = 0, taxV = 0;
  const fm = (x: number) => money(x, symbol);
  const copy = copyButton(() => last ? `Was ${fm(priceV)}, now ${fm(last.final)}. You save ${fm(last.savings)} (${last.effectivePct}%).` : '', 'Copy');
  const stmt = button('Print statement', () => {
    if (!last) return;
    ctx.statement({
      title: 'Discount statement',
      lines: [{ label: 'Price', value: fm(priceV) }, ...last.steps.map((s) => ({ label: s.label.replace(/^([\d.]+) off$/, `${symbol}$1 off`), value: `-${fm(s.off)}` })), ...(taxV ? [{ label: `Tax ${taxV}%`, value: fm(last.tax) }] : []), { label: 'You save', value: `${fm(last.savings)} (${last.effectivePct}%)` }],
      total: { label: 'YOU PAY', value: fm(last.final) },
    });
  }, 'ghost', { class: 'btn--sm' });
  const out = h('div', { class: 'panel ev-mn__out', 'aria-live': 'polite' }, h('div', { class: 'ev-mn__big' }, bigNum, was), stats, steps, note, h('div', { class: 'row' }, copy, stmt));
  const stat = (label: string, value: string, key: string) => h('div', { class: 'stat' }, h('b', { 'data-dc-stat': key }, value), h('span', null, label));

  function render() {
    symbol = sym.value;
    try { localStorage.setItem(KEY, JSON.stringify({ symbol })); } catch { /* ignore */ }
    const p = parseMoney(price.value);
    if (p === null || p < 0) { ctx.error('Type the original price as a number, for example 120 or 49.99.'); out.hidden = true; return; }
    const t = tax.value.trim() ? parseMoney(tax.value) : 0;
    if (t === null || t < 0 || t > 100) { ctx.error('Type a tax rate between 0 and 100, or leave it empty.'); out.hidden = true; return; }
    const ds: Discount[] = [];
    for (const [i, r] of rows.entries()) {
      if (!r.value.value.trim()) continue;
      const v = parseMoney(r.value.value);
      const kind = r.kind.value as 'pct' | 'amount';
      if (v === null || v < 0 || (kind === 'pct' && v > 100)) { ctx.error(`Discount ${i + 1} should be ${kind === 'pct' ? 'a percentage from 0 to 100' : 'an amount of 0 or more'}.`); out.hidden = true; return; }
      ds.push({ kind, value: v });
    }
    ctx.error(null); out.hidden = false;
    priceV = p; taxV = t;
    const r = applyDiscounts(p, ds, t);
    last = r;
    bigNum.textContent = fm(r.final);
    was.textContent = r.savings ? fm(p) : '';
    stats.replaceChildren(stat('You save', fm(r.savings), 'save'), stat('Total discount', `${r.effectivePct}%`, 'pct'), stat('After discounts', fm(r.afterDiscounts), 'after'), ...(t ? [stat(`Tax ${t}%`, fm(r.tax), 'tax')] : []));
    steps.replaceChildren(...r.steps.map((s) => h('li', null, h('span', null, s.label.replace(/^([\d.]+) off$/, `${symbol}$1 off`)), h('span', null, `-${fm(s.off)} = ${fm(s.after)}`))));
    const pctCount = ds.filter((d) => d.kind === 'pct').length;
    note.textContent = pctCount > 1 ? `Stacked discounts apply one after another, so they add up to ${r.effectivePct}% rather than the simple sum of ${ds.filter((d) => d.kind === 'pct').reduce((a, d) => a + d.value, 0)}%.` : '';
    say();
  }
  const say = debounce(() => { if (last) announce(`You pay ${fm(last.final)}, saving ${fm(last.savings)}.`); }, 900);
  const onInput = debounce(render, 80);
  for (const el of [price, tax, sym]) el.addEventListener('input', onInput);

  addRow('20', 'pct');
  root.append(h('style', null, EV_MONEY_CSS + css),
    h('div', { class: 'panel stack' },
      h('div', { class: 'ev-mn__grid' }, field('Original price', price), field('Tax after discount (%)', tax, 'Optional, such as sales tax.'), field('Currency symbol', sym)),
      rowsEl, h('div', { class: 'row' }, addBtn, button('Example: 20% then 10% off', () => {
        while (rows.length > 1) { rows.pop()!.el.remove(); }
        rows[0].value.value = '20'; rows[0].kind.value = 'pct'; addRow('10', 'pct'); price.value = '100'; render();
      }, 'ghost', { class: 'btn--sm' }))),
    out);
  render();
}
