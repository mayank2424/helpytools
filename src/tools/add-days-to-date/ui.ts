import type { ToolContext } from '../../kit/types';
import { h, field, input, select, segmented, button, textarea, announce, debounce, copyButton } from '../../kit/dom';
import { parseDate, isoDate, today, formatLong, formatShort, parseHolidays, isoWeek, dayOfYear } from '../date-difference/dates';
import { EV_DATE_CSS } from '../date-difference/ui';
import { shiftDate, parseAmount, type Unit } from './logic';

const UNITS: { value: Unit; label: string }[] = [
  { value: 'days', label: 'Days' }, { value: 'weeks', label: 'Weeks' }, { value: 'months', label: 'Months' },
  { value: 'years', label: 'Years' }, { value: 'business', label: 'Business days' },
];

export function mount(root: HTMLElement, ctx: ToolContext) {
  let op: 'add' | 'sub' = 'add';
  const start = input({ type: 'date', value: isoDate(today()), 'data-ad-start': '' });
  const opSeg = segmented('Add or subtract', [{ value: 'add', label: 'Add' }, { value: 'sub', label: 'Subtract' }], 'add', (v) => { op = v as 'add' | 'sub'; render(); });
  const amount = input({ type: 'text', inputmode: 'numeric', value: '30', autocomplete: 'off', 'data-ad-amount': '' });
  const unit = select(UNITS, 'days', () => render());
  const hol = textarea({ rows: 3, placeholder: '2026-12-25', 'data-ad-holidays': '' });

  const bigNum = h('span', { class: 'big-num', style: 'font-size:clamp(32px,6vw,56px)', 'data-ad-result': '' });
  const sub = h('p', { class: 'ev-dt__sub', 'data-ad-long': '' });
  const stats = h('div', { class: 'stat-row' });
  const note = h('p', { class: 'muted', style: 'font-size:14px', 'data-ad-note': '' });
  let text = '';
  const copy = copyButton(() => text, 'Copy date');
  const out = h('div', { class: 'panel ev-dt__out', 'aria-live': 'polite' }, bigNum, sub, stats, note, h('div', { class: 'row' }, copy));
  const stat = (label: string, value: string) => h('div', { class: 'stat' }, h('b', null, value), h('span', null, label));

  function render() {
    const s = parseDate(start.value);
    if (!s) { ctx.error('Pick a valid start date.'); out.hidden = true; return; }
    const n = parseAmount(amount.value);
    if (n === null) { ctx.error('Type a whole number, for example 30.'); amount.setAttribute('aria-invalid', 'true'); out.hidden = true; return; }
    const { days: hs, bad } = parseHolidays(hol.value);
    if (bad.length) { ctx.error(`"${bad[0]}" is not a date. Write holidays as YYYY-MM-DD, one per line.`); out.hidden = true; return; }
    amount.removeAttribute('aria-invalid');
    const u = unit.value as Unit;
    const signed = op === 'sub' ? -n : n;
    const r = shiftDate(s, signed, u, hs);
    if (r.date.y < 1 || r.date.y > 9999) { ctx.error('That goes past the years 1 to 9999. Try a smaller number.'); out.hidden = true; return; }
    ctx.error(null); out.hidden = false;
    bigNum.textContent = formatShort(r.date);
    sub.textContent = formatLong(r.date);
    text = isoDate(r.date);
    const wk = isoWeek(r.date);
    stats.replaceChildren(stat('ISO date', isoDate(r.date)), stat('Calendar days', r.calendarDays.toLocaleString('en-US')), stat('ISO week', `${wk.week}, ${wk.year}`), stat('Day of year', String(dayOfYear(r.date))));
    const label = UNITS.find((x) => x.value === u)!.label.toLowerCase();
    note.textContent = `${formatLong(s)} ${op === 'add' ? 'plus' : 'minus'} ${Math.abs(n).toLocaleString('en-US')} ${Math.abs(n) === 1 ? label.replace(/s$/, '') : label}.`
      + (r.clamped ? ` The day moved to ${r.date.d} because that month is shorter.` : '')
      + (u === 'business' ? ` Business days skip Saturdays, Sundays${hs.size ? ' and your holidays' : ''}.` : '');
    say();
  }
  const say = debounce(() => { if (text) announce(sub.textContent || ''); }, 900);
  const onInput = debounce(render, 80);
  for (const el of [start, amount, hol]) el.addEventListener('input', onInput);

  root.append(h('style', null, EV_DATE_CSS + '.ev-ad__seg { display: flex; flex-direction: column; gap: 6px; }'), h('div', { class: 'ev-dt stack', style: 'gap:18px' },
    h('div', { class: 'panel stack' },
      h('div', { class: 'ev-dt__grid' }, field('Start date', start), h('div', { class: 'ev-ad__seg' }, h('span', { class: 'label' }, 'Add or subtract'), opSeg), field('Amount', amount), field('Unit', unit)),
      h('div', { class: 'row' }, button('Today', () => { start.value = isoDate(today()); render(); }, 'ghost'), button('Example: 90 business days', () => { amount.value = '90'; unit.value = 'business'; render(); }, 'ghost')),
      h('details', null, h('summary', null, 'Skip holidays for business days'), field('Holidays (YYYY-MM-DD, one per line)', hol))),
    out));
  render();
}
