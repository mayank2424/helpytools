import type { ToolContext } from '../../kit/types';
import { h, field, button, input, select, textarea, announce } from '../../kit/dom';
import { money } from '../meeting-cost-receipt/logic';
import { summarize, parseList, PER_YEAR, type Sub, type Cycle } from './logic';

const KEY = 'helpytools:subscriptions';
const CYCLES = [{ value: 'week', label: 'Weekly' }, { value: 'month', label: 'Monthly' }, { value: 'quarter', label: 'Quarterly' }, { value: 'year', label: 'Yearly' }];
const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY', 'SGD', 'AED', 'CHF'];
const CSS = `
.ss .ss-rows{display:flex;flex-direction:column;gap:8px}
.ss .ss-row{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(90px,.8fr) minmax(120px,.9fr) 44px;gap:8px;align-items:end}
.ss .ss-row .field{margin:0}
.ss .ss-x{width:44px;height:44px;padding:0}
.ss .ss-bars{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none}
.ss .ss-bar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;font-size:14px}
.ss .ss-bar i{grid-column:1/-1;display:block;height:8px;border-radius:999px;background:var(--paper-2);border:1px solid var(--rule);overflow:hidden}
.ss .ss-bar i b{display:block;height:100%;background:var(--amber)}
.ss .ss-bar span:last-of-type{font-family:var(--mono)}
@media (max-width:560px){.ss .ss-row{grid-template-columns:minmax(0,1fr) 44px}.ss .ss-row .ss-price,.ss .ss-row .ss-cycle{grid-column:auto}.ss .ss-row .ss-x{grid-row:1;grid-column:2}}
`;

interface Saved { currency: string; subs: Sub[] }

export function mount(root: HTMLElement, ctx: ToolContext) {
  const saved = load();
  let subs: Sub[] = saved?.subs?.length ? saved.subs : [{ name: '', price: 0, cycle: 'month' }];
  let currency = saved?.currency || 'USD';

  const rows = h('div', { class: 'ss-rows' });
  const stats = h('div', { class: 'stat-row', 'aria-live': 'polite' });
  const bars = h('ul', { class: 'ss-bars', 'aria-label': 'Yearly cost by subscription' });
  const paste = textarea({ rows: '4', placeholder: 'Music, 10.99, month\nBackup 60 yearly' });

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ currency, subs } satisfies Saved)); } catch { /* private mode */ } };

  function renderRows() {
    rows.replaceChildren(...subs.map((s, i) => {
      const name = input({ value: s.name, placeholder: 'Name, e.g. Music', 'aria-label': `Subscription ${i + 1} name` });
      const price = input({ type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: s.price ? String(s.price) : '', placeholder: '0.00' });
      const cyc = select(CYCLES, s.cycle, (v) => { s.cycle = v as Cycle; update(); });
      name.addEventListener('input', () => { s.name = name.value; update(false); });
      price.addEventListener('input', () => { s.price = Number(price.value); update(); });
      const pf = field(`Price (${currency})`, price); pf.classList.add('ss-price');
      const cf = field('Renews', cyc); cf.classList.add('ss-cycle');
      return h('div', { class: 'ss-row' }, field('Name', name), pf, cf,
        button('×', () => { subs.splice(i, 1); if (!subs.length) subs.push({ name: '', price: 0, cycle: 'month' }); renderRows(); update(); }, 'ghost', { class: 'ss-x', 'aria-label': `Remove ${s.name || `subscription ${i + 1}`}` }));
    }));
  }

  function update(full = true) {
    save();
    const sum = summarize(subs);
    stats.replaceChildren(
      stat(money(sum.month, currency), 'a month'), stat(money(sum.year, currency), 'a year'), stat(money(sum.day, currency), 'a day'), stat(String(sum.count), sum.count === 1 ? 'subscription' : 'subscriptions'));
    if (!full && bars.childElementCount) return;
    bars.replaceChildren(...sum.ranked.map((r) => h('li', { class: 'ss-bar' },
      h('span', null, r.name || 'Unnamed'), h('span', null, `${money(r.year, currency)} a year`),
      h('i', { 'aria-hidden': 'true' }, h('b', { style: `width:${Math.max(2, r.share * 100).toFixed(1)}%` })))));
  }

  function print() {
    const sum = summarize(subs);
    if (!sum.count) { ctx.error('Add at least one subscription with a price.'); return; }
    ctx.error(null);
    const cyc = (c: Cycle) => ({ week: 'wk', month: 'mo', quarter: 'qtr', year: 'yr' })[c];
    ctx.statement({
      title: 'Subscriptions statement',
      lines: [
        ...sum.ranked.slice(0, 12).map((r) => ({ label: `${r.name || 'Unnamed'} (${money(r.price, currency)}/${cyc(r.cycle)})`, value: money(r.year, currency) })),
        ...(sum.ranked.length > 12 ? [{ label: `${sum.ranked.length - 12} more`, value: money(sum.ranked.slice(12).reduce((n, r) => n + r.year, 0), currency) }] : []),
        { label: 'Per month', value: money(sum.month, currency) },
        { label: 'Per day', value: money(sum.day, currency) },
      ],
      total: { label: 'Per year', value: money(sum.year, currency) },
      note: `Weekly counts as ${PER_YEAR.week} payments a year. Your own numbers.`,
    });
  }

  renderRows(); update();
  root.classList.add('ss');
  root.append(h('style', null, CSS), h('div', { class: 'stack' },
    stats,
    h('div', { class: 'row' }, field('Currency', select(CURRENCIES, currency, (v) => { currency = v; renderRows(); update(); }))),
    rows,
    h('div', { class: 'row' },
      button('Add a subscription', () => { subs.push({ name: '', price: 0, cycle: 'month' }); renderRows(); (rows.lastElementChild?.querySelector('input') as HTMLInputElement | null)?.focus(); }, 'ghost'),
      button('Print statement', () => print(), '', { 'data-print': '' }),
      button('Clear list', () => { subs = [{ name: '', price: 0, cycle: 'month' }]; renderRows(); update(); announce('List cleared.'); }, 'ghost')),
    h('details', { class: 'panel' }, h('summary', null, 'Paste a list instead'),
      h('div', { class: 'stack', style: 'margin-top:12px' }, field('One per line: name, price, how often', paste),
        button('Add these', () => {
          const got = parseList(paste.value);
          if (!got.length) { ctx.error('No prices found. Put one subscription per line, like "Music, 10.99, month".'); return; }
          ctx.error(null);
          subs = [...subs.filter((s) => s.name || s.price), ...got];
          paste.value = '';
          renderRows(); update();
          announce(`Added ${got.length} ${got.length === 1 ? 'subscription' : 'subscriptions'}.`);
        }, 'ghost'))),
    h('h3', { style: 'font-size:16px' }, 'Biggest first'), bars));
}

function stat(v: string, label: string) { return h('div', { class: 'stat' }, h('b', null, v), h('span', null, label)); }

function load(): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v || !Array.isArray(v.subs)) return null;
    return { currency: typeof v.currency === 'string' ? v.currency : 'USD', subs: v.subs.filter((s: Sub) => s && typeof s.name === 'string' && ['week', 'month', 'quarter', 'year'].includes(s.cycle)).map((s: Sub) => ({ name: s.name, price: Number(s.price) || 0, cycle: s.cycle })) };
  } catch { return null; }
}
