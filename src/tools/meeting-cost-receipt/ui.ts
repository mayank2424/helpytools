import type { ToolContext } from '../../kit/types';
import { h, field, button, input, select, segmented, announce } from '../../kit/dom';
import { costPerHour, meetingCost, headcount, hourly, money, clock, lengthText, type Group, type RateKind } from './logic';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY', 'SGD', 'AED', 'CHF'];
const CSS = `
.mc .mc-rows{display:flex;flex-direction:column;gap:8px}
.mc .mc-row{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(70px,.7fr) minmax(90px,1fr) 44px;gap:8px;align-items:end}
.mc .mc-row .field{margin:0}
.mc .mc-x{width:44px;height:44px;padding:0}
.mc .mc-meter{display:flex;flex-direction:column;align-items:center;gap:6px;padding:28px 16px;border:1.5px solid var(--ink);border-radius:12px;box-shadow:0 3px 0 var(--ink);background:var(--card);text-align:center}
.mc .mc-cost{font:700 clamp(40px,9vw,76px)/1 var(--mono);letter-spacing:-.04em;color:var(--amber-text);font-variant-numeric:tabular-nums}
.mc .mc-time{font:500 18px/1 var(--mono);color:var(--ink-2);font-variant-numeric:tabular-nums}
.mc .mc-sub{font-size:13px;color:var(--muted)}
@media (max-width:560px){.mc .mc-row{grid-template-columns:minmax(0,1fr) 72px 44px}.mc .mc-row .mc-rate{grid-column:1/3}.mc .mc-row .mc-x{grid-row:1;grid-column:3}}
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let groups: Group[] = [{ label: 'Engineers', people: 4, rate: 75 }, { label: 'Managers', people: 2, rate: 95 }];
  let kind: RateKind = 'hour';
  let currency = guessCurrency();
  let elapsed = 0;       // seconds banked before the current run
  let startedAt = 0;     // performance.now() of the current run, 0 when stopped
  let raf = 0;

  const rows = h('div', { class: 'mc-rows' });
  const costEl = h('p', { class: 'mc-cost', 'data-cost': '' });
  const timeEl = h('p', { class: 'mc-time', 'data-time': '' });
  const rateEl = h('p', { class: 'mc-sub' });
  const minutes = input({ type: 'number', min: '0', step: '1', inputmode: 'numeric', placeholder: '30', 'data-minutes': '' });
  const startBtn = button('Start', () => (startedAt ? pause() : start()), 'amber', { 'data-start': '' });
  const resetBtn = button('Reset', () => { pause(); elapsed = 0; minutes.value = ''; paint(); }, 'ghost');
  const printBtn = button('Print receipt', () => print(), '', { 'data-print': '' });

  const seconds = () => elapsed + (startedAt ? (performance.now() - startedAt) / 1000 : 0);
  const rateLabel = () => (kind === 'year' ? 'Salary per year' : 'Rate per hour');

  function renderRows() {
    rows.replaceChildren(...groups.map((g, i) => {
      const name = input({ value: g.label, placeholder: 'Group, e.g. Designers', 'aria-label': `Group ${i + 1} name` });
      const ppl = input({ type: 'number', min: '0', step: '1', inputmode: 'numeric', value: String(g.people) });
      const rate = input({ type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: String(g.rate) });
      name.addEventListener('input', () => { g.label = name.value; });
      ppl.addEventListener('input', () => { g.people = Number(ppl.value); paint(); });
      rate.addEventListener('input', () => { g.rate = Number(rate.value); paint(); });
      const rm = button('×', () => { groups.splice(i, 1); renderRows(); paint(); }, 'ghost', { class: 'mc-x', 'aria-label': `Remove ${g.label || `group ${i + 1}`}`, disabled: groups.length === 1 });
      const rateField = field(`${rateLabel()} (${currency})`, rate);
      rateField.classList.add('mc-rate');
      return h('div', { class: 'mc-row' }, field('Group', name), field('People', ppl), rateField, rm);
    }));
  }

  function paint() {
    const s = seconds();
    costEl.textContent = money(meetingCost(groups, kind, s), currency);
    timeEl.textContent = clock(s);
    const n = headcount(groups);
    rateEl.textContent = `${n} ${n === 1 ? 'person' : 'people'} · ${money(costPerHour(groups, kind) / 60, currency)} a minute · ${money(costPerHour(groups, kind), currency)} an hour`;
  }

  function tick() { paint(); raf = requestAnimationFrame(tick); }
  function start() {
    if (minutes.value) { elapsed = Number(minutes.value) * 60; minutes.value = ''; }
    startedAt = performance.now();
    startBtn.textContent = 'Pause';
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
  }
  function pause() {
    if (!startedAt) return;
    elapsed = seconds(); startedAt = 0;
    cancelAnimationFrame(raf);
    startBtn.textContent = 'Start';
    paint();
    announce(`Paused at ${lengthText(elapsed)}. So far ${costEl.textContent}.`);
  }
  minutes.addEventListener('input', () => { if (!startedAt) { elapsed = Math.max(0, Number(minutes.value) || 0) * 60; paint(); } });

  function print() {
    const s = seconds();
    if (!headcount(groups) || costPerHour(groups, kind) <= 0) { ctx.error('Add at least one person with a rate above zero.'); return; }
    if (s < 1) { ctx.error('Start the clock or type how many minutes the meeting ran.'); return; }
    ctx.error(null);
    ctx.statement({
      title: 'Meeting receipt',
      lines: [
        ...groups.filter((g) => g.people > 0 && g.rate > 0).map((g) => ({
          label: `${Math.floor(g.people)} × ${g.label || 'People'} @ ${money(hourly(g.rate, kind), currency)}/h`,
          value: money(Math.floor(g.people) * hourly(g.rate, kind) * s / 3600, currency),
        })),
        { label: 'Length', value: lengthText(s) },
        { label: 'Cost per minute', value: money(costPerHour(groups, kind) / 60, currency) },
      ],
      total: { label: 'This meeting', value: money(meetingCost(groups, kind, s), currency) },
      note: kind === 'year' ? 'Salaries over 2,080 working hours a year. Estimates, not payroll.' : 'Rates are estimates, not payroll.',
    });
  }

  const kindSeg = segmented('Rates are', [{ value: 'hour', label: 'Per hour' }, { value: 'year', label: 'Per year' }], kind, (v) => {
    kind = v as RateKind;
    groups = groups.map((g) => ({ ...g, rate: Math.round(kind === 'year' ? g.rate * 2080 : g.rate / 2080) }));
    renderRows(); paint();
  });
  const cur = select(CURRENCIES, currency, (v) => { currency = v; renderRows(); paint(); });

  renderRows(); paint();
  root.classList.add('mc');
  root.append(h('style', null, CSS), h('div', { class: 'stack' },
    h('div', { class: 'mc-meter', 'aria-live': 'off' }, h('p', { class: 'label' }, 'This meeting has cost'), costEl, timeEl, rateEl),
    h('div', { class: 'row' }, startBtn, resetBtn, field('Or minutes so far', minutes)),
    h('div', { class: 'row' }, field('Rates are', kindSeg), field('Currency', cur)),
    rows,
    h('div', { class: 'row' }, button('Add a group', () => { groups.push({ label: '', people: 1, rate: groups[0]?.rate || 50 }); renderRows(); paint(); (rows.lastElementChild?.querySelector('input') as HTMLInputElement | null)?.focus(); }, 'ghost'), printBtn)));
  return () => cancelAnimationFrame(raf);
}

function guessCurrency(): string {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region;
    const map: Record<string, string> = { US: 'USD', GB: 'GBP', IN: 'INR', CA: 'CAD', AU: 'AUD', JP: 'JPY', SG: 'SGD', AE: 'AED', CH: 'CHF' };
    const euro = ['DE', 'FR', 'ES', 'IT', 'NL', 'BE', 'AT', 'IE', 'PT', 'FI', 'GR'];
    return (region && (map[region] || (euro.includes(region) ? 'EUR' : ''))) || 'USD';
  } catch { return 'USD'; }
}
