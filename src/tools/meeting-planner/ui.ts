import type { ToolContext } from '../../kit/types';
import { h, field, input, select, checkbox, announce, debounce, copyButton } from '../../kit/dom';
import { localZone, cityOf, isValidZone, wallIn, formatHM, canonicalZone } from '../time-zone-converter/zones';
import { zonePicker } from '../time-zone-converter/picker';
import { parseDate, isoDate } from '../date-difference/dates';
import { plan, summary, type PlanOptions } from './logic';

const KEY = 'helpytools:everyday:meeting-planner';
const MAX = 6;

const css = `
.ev-mp__chips { display: flex; flex-wrap: wrap; gap: 8px; list-style: none; margin: 0; padding: 0; }
.ev-mp__chip { display: inline-flex; align-items: center; gap: 4px; min-height: 44px; padding: 0 4px 0 14px; border: 1.5px solid var(--ink); border-radius: 999px; background: var(--card); font: 500 14px/1 var(--sans); }
.ev-mp__chip small { font: 400 12px/1 var(--mono); color: var(--muted); }
.ev-mp__chip button { width: 36px; height: 36px; border: 0; border-radius: 999px; background: transparent; color: var(--muted); font-size: 18px; cursor: pointer; }
.ev-mp__chip button:hover { background: var(--paper-2); color: var(--ink); }
.ev-mp__opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr)); gap: 12px; align-items: end; }
.ev-mp__grid { border-collapse: separate; border-spacing: 0 3px; width: 100%; font: 400 13.5px/1.2 var(--mono); }
.ev-mp__grid th { font: 500 12px/1.3 var(--mono); color: var(--muted); text-align: left; padding: 6px 8px; vertical-align: bottom; }
.ev-mp__grid th b { display: block; font: 600 13.5px/1.3 var(--sans); color: var(--ink); }
.ev-mp__grid td, .ev-mp__grid tbody th { padding: 7px 8px; white-space: nowrap; text-align: left; font: 400 13.5px/1.2 var(--mono); color: var(--ink); }
.ev-mp__grid .k-night { background: var(--paper-2); color: var(--muted); }
.ev-mp__grid .k-edge { background: var(--card); color: var(--ink-2); }
.ev-mp__grid .k-work { background: var(--ok-soft); color: var(--ink); }
.ev-mp__grid tr.is-all td, .ev-mp__grid tr.is-all th { background: var(--ink); color: var(--on-ink); font-weight: 600; }
.ev-mp__grid tr.is-all td small { color: var(--on-ink-muted); }
.ev-mp__grid tr > :first-child { border-radius: 6px 0 0 6px; }
.ev-mp__grid tr > :last-child { border-radius: 0 6px 6px 0; }
.ev-mp__grid small { color: var(--muted); font-size: 11px; margin-left: 4px; }
.ev-mp__legend { display: flex; flex-wrap: wrap; gap: 6px 16px; font: 400 12.5px/1.4 var(--mono); color: var(--ink-2); }
.ev-mp__legend i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 6px; vertical-align: -2px; border: 1px solid var(--rule); }
.ev-mp__best { font: 700 clamp(22px, 4vw, 30px)/1.2 var(--mono); letter-spacing: -0.02em; color: var(--amber); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const here = localZone();
  let zones = Array.from(new Set([here, 'Europe/London', 'America/New_York', 'Asia/Kolkata'])).slice(0, 4);
  let opts: PlanOptions = { workStart: 9, workEnd: 17, skipWeekends: true, h12: false };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && Array.isArray(s.zones)) { const z = s.zones.filter((x: unknown) => typeof x === 'string' && isValidZone(x)).map(canonicalZone); if (z.length) zones = Array.from(new Set<string>(z)).slice(0, MAX); }
    if (s && s.opts && typeof s.opts.workStart === 'number' && typeof s.opts.workEnd === 'number') opts = { ...opts, ...s.opts };
  } catch { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ zones, opts })); } catch { /* ignore */ } };

  const t = wallIn(zones[0], Date.now());
  const date = input({ type: 'date', value: isoDate(t), 'data-mp-date': '' });
  const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: `${String(from + i).padStart(2, '0')}:00` }));
  const ws = select(hours(0, 23), String(opts.workStart), (v) => { opts.workStart = Number(v); save(); render(); });
  const we = select(hours(1, 24), String(opts.workEnd), (v) => { opts.workEnd = Number(v); save(); render(); });
  const wk = checkbox('Weekdays only', opts.skipWeekends, (v) => { opts.skipWeekends = v; save(); render(); });
  const h12 = checkbox('12-hour clock', !!opts.h12, (v) => { opts.h12 = v; save(); render(); });

  const chips = h('ul', { class: 'ev-mp__chips', 'aria-label': 'Places in the meeting' });
  const picker = zonePicker('Add a place (2 to 6)', (z) => {
    ctx.error(null);
    if (zones.includes(z)) { announce(`${cityOf(z)} is already in the meeting.`); return; }
    if (zones.length >= MAX) { ctx.error(`A meeting can compare up to ${MAX} places. Remove one first.`); return; }
    zones.push(z); save(); render(); announce(`Added ${cityOf(z)}.`);
  }, (txt) => ctx.error(txt ? `No city or time zone matches "${txt}". Try a big city nearby or a zone such as Asia/Tokyo.` : 'Type a city or time zone first.'));

  const best = h('p', { class: 'ev-mp__best', 'data-mp-best': '' });
  const sumOut = h('pre', { class: 'out', 'data-mp-summary': '' });
  let sumText = '';
  const copy = copyButton(() => sumText, 'Copy summary');
  const thead = h('thead');
  const tbody = h('tbody');
  const gridWrap = h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Hour by hour grid' }, h('table', { class: 'ev-mp__grid', 'data-mp-grid': '' }, h('caption', { class: 'sr-only' }, 'Hour by hour local times. Rows where everyone is in working hours are marked.'), thead, tbody));

  function render() {
    chips.replaceChildren(...zones.map((z, i) => h('li', { class: 'ev-mp__chip' }, cityOf(z), i === 0 ? h('small', null, 'base') : null,
      h('button', { type: 'button', 'aria-label': `Remove ${cityOf(z)}`, disabled: zones.length <= 1, onclick: () => { zones.splice(i, 1); save(); render(); announce(`Removed ${cityOf(z)}.`); } }, '×'))));
    picker.input.disabled = zones.length >= MAX;
    const d = parseDate(date.value);
    if (!d) { ctx.error('Pick a valid date for the meeting.'); return; }
    if (opts.workEnd <= opts.workStart) { ctx.error('Working hours must end after they start.'); return; }
    if (zones.length < 2) { ctx.error(null); best.textContent = 'Add at least one more place to compare.'; tbody.replaceChildren(); thead.replaceChildren(); sumOut.textContent = ''; sumText = ''; return; }
    ctx.error(null);
    const p = plan(zones, d, opts);
    thead.replaceChildren(h('tr', null, ...zones.map((z, i) => h('th', { scope: 'col' }, h('b', null, cityOf(z)), p.offsets[i]))));
    tbody.replaceChildren(...p.slots.map((s) => h('tr', { class: s.all ? 'is-all' : '' }, ...s.cells.map((c, i) => {
      const kids = [c.time, c.dayShift ? h('small', null, c.dayShift > 0 ? '+1d' : '-1d') : null,
        h('span', { class: 'sr-only' }, `, ${c.kind === 'work' ? 'working hours' : c.kind === 'edge' ? 'outside working hours' : 'night'}${i === zones.length - 1 && s.all ? ', everyone free' : ''}`)];
      return i === 0 ? h('th', { scope: 'row', class: `k-${c.kind}` }, ...kids) : h('td', { class: `k-${c.kind}` }, ...kids);
    }))));
    if (p.ranges.length) {
      const r = p.ranges[0];
      best.textContent = `${p.slots[r.start].cells[0].time} to ${formatHM(wallIn(zones[0], p.slots[r.start].instant + (r.end - r.start) * 3600000), opts.h12)} ${cityOf(zones[0])}`;
    } else best.textContent = 'No hour works for everyone';
    sumText = summary(zones, p, opts);
    sumOut.textContent = sumText;
    say(p.ranges.length ? `Best time: ${best.textContent}.` : 'No hour works for everyone on this date.');
  }
  const say = debounce((m: string) => announce(m), 900);
  date.addEventListener('input', debounce(render, 80));

  root.append(h('style', null, css),
    h('div', { class: 'panel stack' }, chips, picker.el,
      h('div', { class: 'ev-mp__opts' }, field('Date (in the first place)', date), field('Working hours start', ws), field('Working hours end', we)),
      h('div', { class: 'row' }, wk, h12)),
    h('section', { class: 'panel stack', 'aria-labelledby': 'ev-mp-best', 'aria-live': 'polite' }, h('h2', { id: 'ev-mp-best', class: 'label' }, 'Best time for everyone'), best, sumOut, h('div', { class: 'row' }, copy)),
    h('div', { class: 'ev-mp__legend', 'aria-hidden': 'true' },
      h('span', null, h('i', { style: 'background:var(--ink)' }), 'Everyone in working hours'), h('span', null, h('i', { style: 'background:var(--ok-soft)' }), 'Working hours'),
      h('span', null, h('i', { style: 'background:var(--card)' }), '7:00 to 22:00'), h('span', null, h('i', { style: 'background:var(--paper-2)' }), 'Night')),
    gridWrap);
  render();
}
