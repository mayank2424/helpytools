import type { ToolContext } from '../../kit/types';
import { h, field, input, select, segmented, button, announce, debounce, copyButton } from '../../kit/dom';
import { downloadFile } from '../../kit/download';
import { amortise, byYear, scheduleCsv, type Schedule } from './logic';
import { money, parseMoney, type Grouping } from './money';

const KEY = 'helpytools:everyday:loan-calculator';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const EV_MONEY_CSS = `
.ev-mn__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); gap: 12px; align-items: end; }
.ev-mn__grid .input { font-family: var(--mono); }
.ev-mn__out { display: flex; flex-direction: column; gap: 14px; }
.ev-mn__big { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; }
.ev-mn__big .big-num { overflow-wrap: anywhere; font-variant-numeric: tabular-nums; font-size: clamp(36px, 7vw, 64px); }
.ev-mn__per { font: 500 16px/1.2 var(--mono); color: var(--muted); }
.ev-mn__out .stat b { font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.ev-mn__seg { display: flex; flex-direction: column; gap: 6px; }
.ev-mn__table td, .ev-mn__table th { text-align: right; font-family: var(--mono); font-variant-numeric: tabular-nums; white-space: nowrap; }
.ev-mn__table td:first-child, .ev-mn__table th:first-child { text-align: left; }
.ev-mn__bar { display: flex; height: 12px; border-radius: 999px; overflow: hidden; border: 1px solid var(--rule); background: var(--paper-2); }
.ev-mn__bar span:first-child { background: var(--ink); }
.ev-mn__bar span:last-child { background: var(--amber); }
.ev-mn__legend { display: flex; flex-wrap: wrap; gap: 6px 18px; font: 400 13px/1.4 var(--mono); color: var(--ink-2); }
.ev-mn__legend i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 6px; vertical-align: -1px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  let s = { amount: '250,000', rate: '6.5', term: '30', unit: 'years', symbol: '$', grouping: 'intl' as Grouping };
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') s = { ...s, ...v }; } catch { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };

  const amount = input({ type: 'text', inputmode: 'decimal', value: s.amount, autocomplete: 'off', 'data-loan-amount': '' });
  const rate = input({ type: 'text', inputmode: 'decimal', value: s.rate, autocomplete: 'off', 'data-loan-rate': '' });
  const term = input({ type: 'text', inputmode: 'numeric', value: s.term, autocomplete: 'off', 'data-loan-term': '' });
  const unitSeg = segmented('Term in', [{ value: 'years', label: 'Years' }, { value: 'months', label: 'Months' }], s.unit, (v) => { s.unit = v; render(); });
  const symbol = input({ type: 'text', value: s.symbol, maxlength: '4', autocomplete: 'off', 'data-loan-symbol': '' });
  const grouping = select([{ value: 'intl', label: '1,234,567.89' }, { value: 'indian', label: '12,34,567.89 (lakh, crore)' }], s.grouping, (v) => { s.grouping = v as Grouping; render(); });
  const start = input({ type: 'month', value: `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`, 'data-loan-start': '' });

  const bigNum = h('span', { class: 'big-num', 'data-loan-payment': '' });
  const stats = h('div', { class: 'stat-row' });
  const bar = h('div', { class: 'ev-mn__bar', role: 'img' });
  const legend = h('p', { class: 'ev-mn__legend' });
  let last: Schedule | null = null;
  let view: 'year' | 'month' = 'year';
  const fm = (x: number) => money(x, s.symbol || '', s.grouping);
  const copy = copyButton(() => last ? `Monthly payment ${fm(last.payment)}, total interest ${fm(last.totalInterest)}, total paid ${fm(last.totalPaid)}` : '', 'Copy');
  const stmt = button('Print statement', () => printStatement(), 'ghost', { class: 'btn--sm' });
  const out = h('div', { class: 'panel ev-mn__out', 'aria-live': 'polite' },
    h('div', { class: 'ev-mn__big' }, bigNum, h('span', { class: 'ev-mn__per' }, 'per month')), stats, bar, legend, h('div', { class: 'row' }, copy, stmt));

  const thead = h('thead');
  const tbody = h('tbody');
  const viewSeg = segmented('Schedule view', [{ value: 'year', label: 'By year' }, { value: 'month', label: 'By month' }], view, (v) => { view = v as 'year' | 'month'; paintTable(); });
  const csvBtn = button('Download CSV', () => { if (last) downloadFile(new File([scheduleCsv(last.rows, startYm())], 'amortisation-schedule.csv', { type: 'text/csv' })); }, 'ghost', { class: 'btn--sm' });
  const tablePanel = h('section', { class: 'panel stack', 'aria-labelledby': 'ev-loan-sched' },
    h('div', { class: 'row', style: 'justify-content:space-between' }, h('h2', { id: 'ev-loan-sched', style: 'font-size:18px' }, 'Amortisation schedule'), h('div', { class: 'row' }, viewSeg, csvBtn)),
    h('div', { class: 'table-wrap', style: 'max-height:560px;overflow:auto', tabindex: '0', role: 'region', 'aria-label': 'Amortisation schedule table' }, h('table', { class: 'table ev-mn__table', 'data-loan-table': '' }, thead, tbody)));

  const startYm = () => { const m = /^(\d{4})-(\d{2})$/.exec(start.value); return m ? { y: +m[1], m: +m[2] } : undefined; };
  const monthLabel = (n: number) => { const st = startYm(); if (!st) return `#${n}`; const t = st.y * 12 + st.m - 1 + n - 1; return `${MONTHS[t % 12]} ${Math.floor(t / 12)}`; };
  const stat = (label: string, value: string, key: string) => h('div', { class: 'stat' }, h('b', { 'data-loan-stat': key }, value), h('span', null, label));

  function inputs() {
    const p = parseMoney(amount.value), r = parseMoney(rate.value), t = parseMoney(term.value);
    if (p === null || p <= 0) return { err: 'Type the loan amount as a number above 0, for example 250000.' };
    if (p > 1e13) return { err: 'That loan amount is too large to work out accurately.' };
    if (r === null || r < 0 || r > 100) return { err: 'Type a yearly interest rate between 0 and 100, for example 6.5.' };
    if (t === null || t <= 0 || !Number.isInteger(s.unit === 'years' ? t * 12 : t)) return { err: `Type the term as a whole number of ${s.unit}.` };
    const months = s.unit === 'years' ? t * 12 : t;
    if (months > 600) return { err: 'The longest term this calculator handles is 50 years (600 months).' };
    return { p, r, months };
  }

  function render() {
    s.amount = amount.value; s.rate = rate.value; s.term = term.value; s.symbol = symbol.value; save();
    const v = inputs();
    if ('err' in v) { ctx.error(v.err!); out.hidden = true; tablePanel.hidden = true; return; }
    ctx.error(null); out.hidden = false; tablePanel.hidden = false;
    const sch = amortise(v.p!, v.r!, v.months!);
    last = sch;
    bigNum.textContent = fm(sch.payment);
    const endLabel = monthLabel(sch.rows.length);
    stats.replaceChildren(
      stat('Total interest', fm(sch.totalInterest), 'interest'), stat('Total paid', fm(sch.totalPaid), 'total'),
      stat('Payments', String(sch.rows.length), 'count'), stat('Last payment', fm(sch.lastPayment), 'last'),
      ...(startYm() ? [stat('Paid off', endLabel, 'end')] : []));
    const pp = sch.totalPaid ? Math.round((v.p! / sch.totalPaid) * 1000) / 10 : 100;
    bar.replaceChildren(h('span', { style: `width:${pp}%` }), h('span', { style: `width:${100 - pp}%` }));
    bar.setAttribute('aria-label', `Principal is ${pp}% of the total paid, interest ${Math.round((100 - pp) * 10) / 10}%.`);
    legend.replaceChildren(h('span', null, h('i', { style: 'background:var(--ink)' }), `Principal ${fm(v.p!)}`), h('span', null, h('i', { style: 'background:var(--amber)' }), `Interest ${fm(sch.totalInterest)}`));
    paintTable();
    say();
  }
  function paintTable() {
    if (!last) return;
    const th = (t: string) => h('th', { scope: 'col' }, t);
    if (view === 'year') {
      thead.replaceChildren(h('tr', null, th('Year'), th('Principal'), th('Interest'), th('Paid'), th('Balance')));
      tbody.replaceChildren(...byYear(last.rows).map((y) => h('tr', null, h('td', null, String(y.year)), h('td', null, fm(y.principal)), h('td', null, fm(y.interest)), h('td', null, fm(y.paid)), h('td', null, fm(y.balance)))));
    } else {
      thead.replaceChildren(h('tr', null, th('Month'), th('Payment'), th('Principal'), th('Interest'), th('Balance')));
      tbody.replaceChildren(...last.rows.map((r) => h('tr', null, h('td', null, monthLabel(r.n)), h('td', null, fm(r.payment)), h('td', null, fm(r.principal)), h('td', null, fm(r.interest)), h('td', null, fm(r.balance)))));
    }
  }
  function printStatement() {
    const v = inputs();
    if ('err' in v || !last) return;
    ctx.statement({
      title: 'Loan statement',
      lines: [
        { label: 'Loan amount', value: fm(v.p!) }, { label: 'Interest rate', value: `${v.r}% a year` },
        { label: 'Term', value: `${v.months} months` }, { label: 'Monthly payment', value: fm(last.payment) },
        { label: 'Total interest', value: fm(last.totalInterest) },
      ],
      total: { label: 'TOTAL PAID', value: fm(last.totalPaid) },
      note: 'Standard amortisation formula, rounded to the cent. A lender’s figures can differ with fees and their own rounding.',
    });
  }
  const say = debounce(() => { if (last) announce(`Monthly payment ${fm(last.payment)}. Total interest ${fm(last.totalInterest)}.`); }, 900);
  const onInput = debounce(render, 100);
  for (const el of [amount, rate, term, symbol, start]) el.addEventListener('input', onInput);

  root.append(h('style', null, EV_MONEY_CSS),
    h('div', { class: 'panel stack' },
      h('div', { class: 'ev-mn__grid' }, field('Loan amount', amount), field('Interest rate (% a year)', rate), field('Term', term),
        h('div', { class: 'ev-mn__seg' }, h('span', { class: 'label' }, 'Term in'), unitSeg)),
      h('div', { class: 'ev-mn__grid' }, field('Currency symbol', symbol), field('Number style', grouping), field('First payment', start)),
      h('div', { class: 'row' }, button('Example: 10 lakh at 8.5% for 20 years', () => {
        amount.value = '10,00,000'; rate.value = '8.5'; term.value = '20'; symbol.value = '₹'; s.grouping = 'indian'; grouping.value = 'indian';
        if (s.unit !== 'years') (unitSeg.querySelector('button') as HTMLButtonElement).click();
        render();
      }, 'ghost', { class: 'btn--sm' }))),
    out, tablePanel);
  render();
}
