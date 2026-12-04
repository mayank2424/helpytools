import type { ToolContext } from '../../kit/types';
import { h, field, button, input, select, announce, debounce, copyButton } from '../../kit/dom';
import { parseEcbXml, convert, crossRate, formatAmount, formatRate, parseAmount, formatEcbDate, ageInDays, type EcbRates } from './logic';

const KEY = 'helpytools:everyday:currency-converter';
const URL_RATES = '/engines/rates/eurofxref-daily.xml';
const COMMON = ['USD', 'EUR', 'GBP', 'JPY', 'INR', 'CNY', 'CAD', 'AUD', 'CHF', 'SGD'];

const css = `
.ev-cc__source { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 16px; }
.ev-cc__source strong { font: 600 16px/1.3 var(--sans); }
.ev-cc__date { font: 600 14px/1 var(--mono); color: var(--amber-text); }
.ev-cc__form { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) auto minmax(0, 1fr); gap: 12px; align-items: end; }
.ev-cc__form .input { font-family: var(--mono); font-size: 18px; }
.ev-cc__swap { min-width: 44px; }
@media (max-width: 720px) { .ev-cc__form { grid-template-columns: minmax(0, 1fr); } .ev-cc__swap { width: 100%; } }
.ev-cc__out { display: flex; flex-direction: column; gap: 8px; padding: 24px 20px; }
.ev-cc__from { font: 500 16px/1.2 var(--mono); color: var(--muted); }
.ev-cc__res { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; }
.ev-cc__res .big-num { font-variant-numeric: tabular-nums; overflow-wrap: anywhere; font-size: clamp(36px, 7vw, 64px); }
.ev-cc__code { font: 600 22px/1 var(--mono); color: var(--ink); }
.ev-cc__rates { font: 400 14px/1.6 var(--mono); color: var(--ink-2); }
.ev-cc__table td:nth-child(3) { text-align: right; font-family: var(--mono); font-variant-numeric: tabular-nums; }
.ev-cc__table th:nth-child(3) { text-align: right; }
.ev-cc__table td:first-child { font-family: var(--mono); font-weight: 600; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let saved = { amount: '100', from: 'USD', to: 'EUR' };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw.from === 'string' && typeof raw.to === 'string') saved = { amount: String(raw.amount ?? '100'), from: raw.from, to: raw.to };
  } catch { /* ignore */ }

  let data: EcbRates | null = null;
  let lastText = '';
  const names = (() => {
    try { const dn = new Intl.DisplayNames(['en'], { type: 'currency' }); return (c: string) => dn.of(c) || c; } catch { return (c: string) => c; }
  })();

  const sourceTitle = h('strong', null, 'Loading European Central Bank reference rates');
  const sourceDate = h('span', { class: 'ev-cc__date', 'data-rates-date': '' });
  const stale = h('p', { class: 'muted', style: 'font-size:14px', hidden: true });
  const source = h('div', { class: 'notice stack', style: 'gap:6px', 'data-rates-source': '' },
    h('div', { class: 'ev-cc__source' }, sourceTitle, sourceDate),
    h('p', { style: 'font-size:14px' }, 'These are reference rates for information, not what a bank, card or money transfer service charges. They add their own margin and fees.'),
    stale);

  const amountIn = input({ type: 'text', inputmode: 'decimal', autocomplete: 'off', value: saved.amount, disabled: true });
  const fromSel = select([], undefined);
  const toSel = select([], undefined);
  fromSel.disabled = true; toSel.disabled = true;
  const swapBtn = button('Swap', () => { const f = fromSel.value; fromSel.value = toSel.value; toSel.value = f; update(); announce(`Swapped. Converting ${fromSel.value} to ${toSel.value}.`); }, 'ghost', { class: 'ev-cc__swap', 'aria-label': 'Swap currencies', disabled: true });

  const fromLine = h('p', { class: 'ev-cc__from', 'data-cc-from': '' });
  const bigNum = h('span', { class: 'big-num', 'data-cc-result': '' }, '');
  const codeEl = h('span', { class: 'ev-cc__code' });
  const ratesLine = h('p', { class: 'ev-cc__rates', 'data-cc-rates': '' });
  const copy = copyButton(() => lastText, 'Copy result');
  const out = h('div', { class: 'panel ev-cc__out', 'aria-live': 'polite' }, fromLine, h('div', { class: 'ev-cc__res' }, bigNum, codeEl), ratesLine, h('div', { class: 'row' }, copy));

  const tableTitle = h('h2', { class: 'label' }, 'In other currencies');
  const tbody = h('tbody');
  const tablePanel = h('div', { class: 'panel stack' }, tableTitle, h('div', { class: 'table-wrap' }, h('table', { class: 'table ev-cc__table' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Code'), h('th', { scope: 'col' }, 'Currency'), h('th', { scope: 'col' }, 'Amount'))), tbody)));

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ amount: amountIn.value, from: fromSel.value, to: toSel.value })); } catch { /* ignore */ } };

  function update() {
    if (!data) return;
    const amount = parseAmount(amountIn.value);
    if (amount === null) {
      ctx.error(amountIn.value.trim() ? 'Type the amount as a number, for example 250 or 1,250.50.' : 'Type an amount to convert.');
      amountIn.setAttribute('aria-invalid', 'true');
      return;
    }
    if (amount > 1e15) { ctx.error('That amount is too large to convert accurately.'); amountIn.setAttribute('aria-invalid', 'true'); return; }
    ctx.error(null);
    amountIn.removeAttribute('aria-invalid');
    const from = fromSel.value, to = toSel.value;
    const value = convert(amount, from, to, data.rates);
    fromLine.textContent = `${formatAmount(amount)} ${from} =`;
    bigNum.textContent = formatAmount(value);
    codeEl.textContent = to;
    ratesLine.replaceChildren(
      h('span', null, `1 ${from} = ${formatRate(crossRate(from, to, data.rates))} ${to}`), h('br'),
      h('span', null, `1 ${to} = ${formatRate(crossRate(to, from, data.rates))} ${from}`));
    lastText = `${formatAmount(amount)} ${from} = ${formatAmount(value)} ${to} (ECB reference rate, ${formatEcbDate(data.date)})`;
    tableTitle.textContent = `${formatAmount(amount)} ${from} in other currencies`;
    const rows = COMMON.filter((c) => c !== from && data!.rates[c]);
    tbody.replaceChildren(...rows.map((c) => h('tr', null, h('td', null, c), h('td', null, names(c)), h('td', null, formatAmount(convert(amount, from, c, data!.rates))))));
    save();
  }
  const announceResult = debounce(() => { if (data && lastText) announce(lastText); }, 900);
  const onInput = debounce(() => { update(); announceResult(); }, 100);
  amountIn.addEventListener('input', onInput);
  fromSel.addEventListener('change', () => { update(); announceResult(); });
  toSel.addEventListener('change', () => { update(); announceResult(); });

  root.append(
    h('style', null, css),
    source,
    h('div', { class: 'panel' }, h('div', { class: 'ev-cc__form' },
      h('div', { class: 'ev-cc__amount' }, field('Amount', amountIn)),
      field('From', fromSel), h('div', { class: 'field' }, swapBtn), field('To', toSel))),
    out,
    tablePanel,
  );
  out.hidden = true; tablePanel.hidden = true;

  (async () => {
    try {
      const res = await fetch(URL_RATES);
      if (!res.ok) throw new Error('fetch');
      let parsed: EcbRates;
      try { parsed = parseEcbXml(await res.text()); } catch { ctx.error('The exchange rate file could not be read. Please reload the page.'); sourceTitle.textContent = 'Reference rates unavailable'; return; }
      data = parsed;
    } catch {
      ctx.error('Could not load the exchange rates. Check your connection and reload the page.');
      sourceTitle.textContent = 'Reference rates unavailable';
      return;
    }
    const codes = Object.keys(data.rates).sort();
    const opts = codes.map((c) => ({ value: c, label: `${c}  ${names(c)}` }));
    for (const s of [fromSel, toSel]) s.replaceChildren(...opts.map((o) => h('option', { value: o.value }, o.label)));
    fromSel.value = codes.includes(saved.from) ? saved.from : 'USD';
    toSel.value = codes.includes(saved.to) ? saved.to : 'EUR';
    sourceTitle.textContent = 'European Central Bank reference rates';
    sourceDate.textContent = formatEcbDate(data.date);
    const age = ageInDays(data.date, new Date());
    if (age > 4) { stale.hidden = false; stale.textContent = `These rates are ${age} days old. The ECB publishes new rates on working days.`; }
    [amountIn, fromSel, toSel, swapBtn].forEach((el) => (el.disabled = false));
    out.hidden = false; tablePanel.hidden = false;
    update();
  })();
}
