import type { ToolContext } from '../../kit/types';
import { h, field, input, button, announce, debounce, copyButton } from '../../kit/dom';
import { parseDate, isoDate, today, formatLong, formatYmd } from '../date-difference/dates';
import { EV_DATE_CSS } from '../date-difference/ui';
import { age, type Age } from './logic';

/** PRESET keys: `lead` ('days': the big number is the age in days instead of years). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const inDays = ctx.preset.lead === 'days';
  const birth = input({ type: 'date', value: '1990-06-15', max: isoDate(today()), 'data-age-birth': '' });
  const on = input({ type: 'date', value: isoDate(today()), 'data-age-on': '' });
  const todayBtn = button('Today', () => { on.value = isoDate(today()); render(); }, 'ghost');

  const bigNum = h('span', { class: 'big-num', 'data-age-years': '' });
  const unit = h('span', { class: 'ev-dt__unit' });
  const sub = h('p', { class: 'ev-dt__sub', 'data-age-exact': '' });
  const stats = h('div', { class: 'stat-row' });
  const kv = h('dl', { class: 'kv' });
  let last: Age | null = null;
  const copy = copyButton(() => last ? `Age: ${formatYmd(last.ymd)}. Born on a ${last.bornOn}. Next birthday: ${formatLong(last.nextBirthday)}.` : '', 'Copy');
  const out = h('div', { class: 'panel ev-dt__out', 'aria-live': 'polite' }, h('div', { class: 'ev-dt__big' }, bigNum, unit), sub, stats, kv, h('div', { class: 'row' }, copy));
  const stat = (label: string, value: string, key: string) => h('div', { class: 'stat' }, h('b', { 'data-age-stat': key }, value), h('span', null, label));
  const n = (x: number) => x.toLocaleString('en-US');

  function render() {
    const b = parseDate(birth.value), o = parseDate(on.value);
    if (!b) { ctx.error('Pick a valid date of birth.'); out.hidden = true; return; }
    if (!o) { ctx.error('Pick a valid date to work out the age on.'); out.hidden = true; return; }
    const a = age(b, o);
    if (!a) { ctx.error('The date of birth is after the age date. Pick an earlier date of birth.'); out.hidden = true; return; }
    ctx.error(null); out.hidden = false; last = a;
    bigNum.textContent = inDays ? n(a.totalDays) : String(a.ymd.years);
    unit.textContent = inDays ? (a.totalDays === 1 ? 'day' : 'days') : a.ymd.years === 1 ? 'year' : 'years';
    sub.textContent = `${formatYmd(a.ymd)} old on ${formatLong(o)}`;
    stats.replaceChildren(inDays ? stat('Years', n(a.ymd.years), 'years') : '', stat('Months', n(a.totalMonths), 'months'), stat('Weeks', n(a.totalWeeks), 'weeks'), inDays ? '' : stat('Days', n(a.totalDays), 'days'));
    kv.replaceChildren(...[
      h('dt', null, 'Born on'), h('dd', { 'data-age-born': '' }, `a ${a.bornOn} (${formatLong(b)})`),
      h('dt', null, 'Next birthday'), h('dd', { 'data-age-next': '' }, a.isBirthday ? `Today, turning ${a.turning}. Happy birthday.` : `${formatLong(a.nextBirthday)}, turning ${a.turning}, in ${n(a.daysToBirthday)} ${a.daysToBirthday === 1 ? 'day' : 'days'}`),
      b.m === 2 && b.d === 29 ? h('dt', null, 'Leap day') : null,
      b.m === 2 && b.d === 29 ? h('dd', null, 'In years without 29 February the birthday is counted on 28 February. Some countries use 1 March for legal purposes.') : null,
    ].filter((x): x is HTMLElement => !!x));
    say();
  }
  const say = debounce(() => { if (last) announce(`${formatYmd(last.ymd)} old.`); }, 900);
  const onInput = debounce(render, 80);
  birth.addEventListener('input', onInput);
  on.addEventListener('input', onInput);

  root.append(h('style', null, EV_DATE_CSS), h('div', { class: 'ev-dt stack', style: 'gap:18px' },
    h('div', { class: 'panel stack' }, h('div', { class: 'ev-dt__grid' }, field('Date of birth', birth), field('Age on', on)), h('div', { class: 'row' }, todayBtn)),
    out));
  render();
}
