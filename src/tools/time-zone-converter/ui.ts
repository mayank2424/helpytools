import type { ToolContext } from '../../kit/types';
import { h, field, input, select, button, checkbox, announce, debounce, copyButton } from '../../kit/dom';
import { allZones, localZone, wallIn, parseLocalInput, toLocalInput, cityOf, isValidZone, canonicalZone } from './zones';
import { convertTime, rowsToText, type ZoneRow } from './logic';
import { zonePicker } from './picker';

const KEY = 'helpytools:everyday:time-zone-converter';
const DEFAULTS = ['UTC', 'America/New_York', 'Europe/London', 'Asia/Kolkata', 'Asia/Tokyo'];

const css = `
.ev-tz__list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.ev-tz__row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 16px; align-items: center; padding: 14px 8px 14px 16px; background: var(--card); border: 1px solid var(--rule); border-radius: 8px; }
.ev-tz__row h3 { font-size: 17px; letter-spacing: -0.01em; }
.ev-tz__zone { font: 400 12.5px/1.3 var(--mono); color: var(--muted); overflow-wrap: anywhere; }
.ev-tz__time { font: 700 clamp(28px, 5vw, 40px)/1 var(--mono); letter-spacing: -0.03em; color: var(--ink); font-variant-numeric: tabular-nums; }
.ev-tz__meta { display: flex; flex-wrap: wrap; gap: 6px 12px; font: 400 13px/1.4 var(--mono); color: var(--ink-2); }
.ev-tz__right { display: flex; align-items: center; gap: 6px; }
.ev-tz__tag { display: inline-flex; padding: 2px 7px; border-radius: 4px; background: var(--paper-2); font: 500 11.5px/1.4 var(--mono); color: var(--ink-2); }
.ev-tz__tag--on { background: var(--amber-soft); color: var(--amber-text); }
.ev-tz__shift { color: var(--amber-text); font-weight: 600; }
.ev-tz__x { width: 44px; height: 44px; border: 0; border-radius: 6px; background: transparent; color: var(--muted); font-size: 22px; cursor: pointer; }
.ev-tz__x:hover { background: var(--paper-2); color: var(--ink); }
.ev-tz__src { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 12px; align-items: end; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const here = localZone();
  let targets: string[] = [...DEFAULTS];
  let source = here;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && Array.isArray(s.targets)) targets = Array.from(new Set<string>(s.targets.filter((z: unknown) => typeof z === 'string' && isValidZone(z)).map(canonicalZone))).slice(0, 24);
    if (s && typeof s.source === 'string' && isValidZone(s.source)) source = canonicalZone(s.source);
  } catch { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ targets, source })); } catch { /* ignore */ } };

  const zones = allZones();
  if (!zones.includes(source)) zones.unshift(source);
  const srcSel = select(zones.map((z) => ({ value: z, label: z === here ? `${z} (your zone)` : z })), source, (v) => { source = v; save(); render(); });
  srcSel.setAttribute('data-tz-source', '');
  const nowW = wallIn(source, Date.now());
  const when = input({ type: 'datetime-local', value: toLocalInput(nowW), step: '60', 'data-tz-when': '' });
  const h12 = checkbox('12-hour clock', false, () => render());
  const nowBtn = button('Now', () => { when.value = toLocalInput(wallIn(source, Date.now())); render(); announce('Set to the current time.'); }, 'ghost');

  const list = h('ul', { class: 'ev-tz__list', 'aria-label': 'Converted times', 'aria-live': 'polite' });
  let rows: ZoneRow[] = [];
  const copy = copyButton(() => rowsToText(rows), 'Copy all');
  const picker = zonePicker('Add a city or time zone', (z) => {
    ctx.error(null);
    if (!targets.includes(z)) { targets.push(z); save(); render(); announce(`Added ${cityOf(z)}.`); }
    else announce(`${cityOf(z)} is already in the list.`);
  }, (t) => ctx.error(t ? `No city or time zone matches "${t}". Try a big city nearby or a zone such as Asia/Tokyo.` : 'Type a city or time zone first.'));

  function render() {
    const w = parseLocalInput(when.value);
    if (!w) { ctx.error('Pick a date and time to convert.'); return; }
    ctx.error(null);
    const res = convertTime(source, w, targets, h12.input.checked);
    rows = res.rows;
    list.replaceChildren(...rows.map((r, i) => h('li', { class: 'ev-tz__row', 'data-zone': r.zone },
      h('div', { class: 'stack', style: 'gap:6px' },
        h('div', null, h('h3', null, r.city), h('p', { class: 'ev-tz__zone' }, r.zone)),
        h('p', { class: 'ev-tz__time', 'data-tz-time': '' }, r.time),
        h('p', { class: 'ev-tz__meta' },
          h('span', { 'data-tz-day': '' }, r.day),
          r.dayShift ? h('span', { class: 'ev-tz__shift' }, r.dayShift > 0 ? `next day` : `previous day`) : null,
          h('span', null, r.offset), r.abbr && !/^GMT|^UTC/.test(r.abbr) ? h('span', null, r.abbr) : null,
          h('span', null, r.relative))),
      h('div', { class: 'ev-tz__right' },
        h('span', { class: `ev-tz__tag${r.dst === 'on' ? ' ev-tz__tag--on' : ''}`, 'data-tz-dst': r.dst }, r.dst === 'on' ? 'DST on' : r.dst === 'off' ? 'DST off' : 'No DST'),
        h('button', { type: 'button', class: 'ev-tz__x', 'aria-label': `Remove ${r.city}`, onclick: () => { targets.splice(i, 1); save(); render(); announce(`Removed ${r.city}.`); } }, '×')))));
    if (!rows.length) list.append(h('li', { class: 'muted' }, 'Add a city or time zone to see the time there.'));
  }
  const onInput = debounce(render, 80);
  when.addEventListener('input', onInput);

  root.append(h('style', null, css),
    h('div', { class: 'panel stack' },
      h('div', { class: 'ev-tz__src' }, field('Date and time', when), field('In time zone', srcSel)),
      h('div', { class: 'row' }, nowBtn, h12, copy)),
    picker.el, list);
  render();
}
