import type { ToolContext } from '../../kit/types';
import { h, field, input, button, checkbox, textarea, announce, debounce, copyButton } from '../../kit/dom';
import { parseDate, isoDate, today, addMonths, formatLong, formatYmd, parseHolidays } from './dates';
import { difference, type Difference } from './logic';

export const EV_DATE_CSS = `
.ev-dt__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 12px; align-items: end; }
.ev-dt__out { display: flex; flex-direction: column; gap: 14px; }
.ev-dt__big { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; }
.ev-dt__big .big-num { overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.ev-dt__unit { font: 600 22px/1 var(--mono); }
.ev-dt__sub { font-size: 18px; color: var(--ink-2); }
.ev-dt__out .stat b { font-variant-numeric: tabular-nums; }
.ev-dt details summary { cursor: pointer; font: 500 14px/1.3 var(--mono); color: var(--ink-2); min-height: 44px; display: flex; align-items: center; }
.ev-dt .textarea { min-height: 96px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const t = today();
  const start = input({ type: 'date', value: isoDate(t), 'data-dd-start': '' });
  const end = input({ type: 'date', value: isoDate({ y: t.y + 1, m: 1, d: 1 }), 'data-dd-end': '' });
  const incl = checkbox('Include the end date', false, () => render());
  const hol = textarea({ rows: 3, placeholder: '2026-12-25\n2027-01-01', 'data-dd-holidays': '' });
  const swap = button('Swap dates', () => { const v = start.value; start.value = end.value; end.value = v; render(); announce('Dates swapped.'); }, 'ghost');
  const example = button('Example', () => { start.value = '2026-01-15'; end.value = '2026-12-25'; render(); }, 'ghost');

  const bigNum = h('span', { class: 'big-num', 'data-dd-days': '' });
  const unit = h('span', { class: 'ev-dt__unit' });
  const sub = h('p', { class: 'ev-dt__sub', 'data-dd-ymd': '' });
  const stats = h('div', { class: 'stat-row' });
  const range = h('p', { class: 'muted', style: 'font-size:14px' });
  let last: Difference | null = null;
  const copy = copyButton(() => last ? `${start.value} to ${end.value}: ${last.summary}, ${last.businessDays} business days` : '', 'Copy summary');
  const out = h('div', { class: 'panel ev-dt__out', 'aria-live': 'polite' }, h('div', { class: 'ev-dt__big' }, bigNum, unit), sub, stats, range, h('div', { class: 'row' }, copy));
  const stat = (label: string, value: string, key: string) => h('div', { class: 'stat' }, h('b', { 'data-dd-stat': key }, value), h('span', null, label));

  function render() {
    const a = parseDate(start.value), b = parseDate(end.value);
    if (!a || !b) { ctx.error(`Pick a valid ${!a ? 'start' : 'end'} date.`); out.hidden = true; return; }
    const { days: hs, bad } = parseHolidays(hol.value);
    if (bad.length) { ctx.error(`"${bad[0]}" is not a date. Write holidays as YYYY-MM-DD, one per line.`); out.hidden = true; return; }
    ctx.error(null); out.hidden = false;
    const d = difference(a, b, incl.input.checked, hs);
    last = d;
    const abs = Math.abs(d.days);
    bigNum.textContent = d.days.toLocaleString('en-US');
    unit.textContent = abs === 1 ? 'day' : 'days';
    sub.textContent = `${d.reversed ? 'Minus ' : ''}${formatYmd(d.ymd)}`;
    stats.replaceChildren(
      stat('Weeks and days', `${d.weeks}w ${d.weekDays}d`, 'weeks'),
      stat('Whole months', d.months.toLocaleString('en-US'), 'months'),
      stat('Business days', d.businessDays.toLocaleString('en-US'), 'business'),
      stat('Weekend days', d.weekendDays.toLocaleString('en-US'), 'weekend'),
      stat('Hours (24 a day)', d.hours.toLocaleString('en-US'), 'hours'),
    );
    range.textContent = `From ${formatLong(a)} to ${formatLong(b)}${incl.input.checked ? ', counting the end date' : ''}. Business days are Monday to Friday${hs.size ? `, minus ${hs.size} ${hs.size === 1 ? 'holiday' : 'holidays'}` : ''}.`;
    if (d.reversed) range.textContent += ' The end date is before the start date.';
    announceIt();
  }
  const announceIt = debounce(() => { if (last) announce(last.summary); }, 900);
  const onInput = debounce(render, 80);
  for (const el of [start, end, hol]) el.addEventListener('input', onInput);
  // Quick ranges from the start date.
  const quick = h('div', { class: 'row' }, ...[['+30 days', 0, 30], ['+3 months', 3, 0], ['+1 year', 12, 0]].map(([label, mo, dd]) => button(String(label), () => {
    const a = parseDate(start.value) || today();
    const b = addMonths(a, Number(mo));
    const t2 = new Date(Date.UTC(2000, 0, 1)); t2.setUTCFullYear(b.y, b.m - 1, b.d + Number(dd));
    end.value = isoDate({ y: t2.getUTCFullYear(), m: t2.getUTCMonth() + 1, d: t2.getUTCDate() });
    render();
  }, 'ghost', { class: 'btn--sm' })));

  root.append(h('style', null, EV_DATE_CSS), h('div', { class: 'ev-dt stack', style: 'gap:18px' },
    h('div', { class: 'panel stack' },
      h('div', { class: 'ev-dt__grid' }, field('Start date', start), field('End date', end)),
      h('div', { class: 'row' }, incl, swap, example), quick,
      h('details', null, h('summary', null, 'Skip holidays in business days'), field('Holidays (YYYY-MM-DD, one per line)', hol))),
    out));
  render();
}
