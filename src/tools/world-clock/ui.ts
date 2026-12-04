import type { ToolContext } from '../../kit/types';
import { h, checkbox, announce } from '../../kit/dom';
import { localZone, cityOf } from '../time-zone-converter/zones';
import { zonePicker } from '../time-zone-converter/picker';
import { clockFace, cleanZones } from './logic';

const KEY = 'helpytools:everyday:world-clock';
const DEFAULTS = ['America/New_York', 'Europe/London', 'Asia/Kolkata', 'Asia/Tokyo'];

const css = `
.ev-wc__here { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 10px 24px; }
.ev-wc__here .big-num { font-variant-numeric: tabular-nums; }
.ev-wc__here .big-num small { font-size: 0.45em; color: var(--muted); letter-spacing: 0; }
.ev-wc__grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 12px; }
.ev-wc__card { position: relative; display: flex; flex-direction: column; gap: 6px; padding: 16px 16px 14px; background: var(--card); border: 1.5px solid var(--ink); border-radius: var(--radius); box-shadow: 0 3px 0 var(--ink); }
.ev-wc__card h3 { font-size: 17px; padding-right: 40px; overflow-wrap: anywhere; }
.ev-wc__time { font: 700 40px/1 var(--mono); letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.ev-wc__time small { font-size: 16px; color: var(--muted); letter-spacing: 0; margin-left: 4px; }
.ev-wc__meta { font: 400 13px/1.5 var(--mono); color: var(--ink-2); }
.ev-wc__tags { display: flex; flex-wrap: wrap; gap: 6px; }
.ev-wc__tag { padding: 2px 7px; border-radius: 4px; background: var(--paper-2); font: 500 11.5px/1.4 var(--mono); color: var(--ink-2); }
.ev-wc__tag--on { background: var(--amber-soft); color: var(--amber-text); }
.ev-wc__tag--ok { background: var(--ok-soft); color: var(--ok); }
.ev-wc__x { position: absolute; top: 6px; right: 6px; width: 44px; height: 44px; border: 0; border-radius: 6px; background: transparent; color: var(--muted); font-size: 22px; cursor: pointer; }
.ev-wc__x:hover { background: var(--paper-2); color: var(--ink); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const here = localZone();
  let zones = [...DEFAULTS];
  let h12 = false;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && Array.isArray(s.zones)) zones = cleanZones(s.zones);
    if (s && typeof s.h12 === 'boolean') h12 = s.h12;
  } catch { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ zones, h12 })); } catch { /* ignore */ } };

  const hereTime = h('p', { class: 'big-num', 'data-wc-here': '' });
  const hereMeta = h('p', { class: 'ev-wc__meta' });
  const grid = h('ul', { class: 'ev-wc__grid', 'aria-label': 'Your clocks' });
  const empty = h('p', { class: 'muted' }, 'No clocks yet. Add a city above.');
  const h12Box = checkbox('12-hour clock', h12, (v) => { h12 = v; save(); build(); tick(); });
  const picker = zonePicker('Add a clock', (z) => {
    ctx.error(null);
    if (zones.includes(z)) { announce(`${cityOf(z)} is already on your list.`); return; }
    if (zones.length >= 24) { ctx.error('You can keep up to 24 clocks. Remove one first.'); return; }
    zones.push(z); save(); build(); tick(); announce(`Added a clock for ${cityOf(z)}.`);
  }, (t) => ctx.error(t ? `No city or time zone matches "${t}". Try a big city nearby or a zone such as Asia/Tokyo.` : 'Type a city or time zone first.'));

  let cards: { zone: string; time: HTMLElement; meta: HTMLElement; tags: HTMLElement; li: HTMLElement }[] = [];
  function build() {
    cards = zones.map((zone) => {
      const time = h('p', { class: 'ev-wc__time', 'data-wc-time': '' });
      const meta = h('p', { class: 'ev-wc__meta' });
      const tags = h('div', { class: 'ev-wc__tags' });
      const city = cityOf(zone);
      const li = h('li', { class: 'ev-wc__card', 'data-zone': zone },
        h('h3', null, city), time, meta, tags,
        h('button', { type: 'button', class: 'ev-wc__x', 'aria-label': `Remove ${city}`, onclick: () => { zones = zones.filter((z) => z !== zone); save(); build(); tick(); announce(`Removed ${city}.`); } }, '×'));
      return { zone, time, meta, tags, li };
    });
    grid.replaceChildren(...cards.map((c) => c.li));
    empty.hidden = zones.length > 0;
  }
  function tick() {
    const now = Date.now();
    const me = clockFace(here, now, here, h12);
    hereTime.replaceChildren(me.time, h('small', null, `:${me.seconds}`));
    hereMeta.textContent = `${me.day} · ${me.offset} · your time zone ${here}`;
    for (const c of cards) {
      const f = clockFace(c.zone, now, here, h12);
      c.time.replaceChildren(f.time, h('small', null, f.seconds));
      c.meta.textContent = `${f.day}${f.dayShift ? (f.dayShift > 0 ? ', tomorrow' : ', yesterday') : ''} · ${f.offset} · ${f.relative}`;
      c.tags.replaceChildren(
        h('span', { class: `ev-wc__tag${f.dst === 'on' ? ' ev-wc__tag--on' : ''}` }, f.dst === 'on' ? 'DST on' : f.dst === 'off' ? 'DST off' : 'No DST'),
        ...(f.office ? [h('span', { class: 'ev-wc__tag ev-wc__tag--ok' }, 'Office hours')] : []));
    }
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const loop = () => { tick(); timer = setTimeout(loop, 1000 - (Date.now() % 1000) + 5); };

  root.append(h('style', null, css),
    h('section', { class: 'panel ev-wc__here', 'aria-label': 'Your time' }, h('div', { class: 'stack', style: 'gap:8px' }, h('p', { class: 'label' }, 'Your time'), hereTime, hereMeta), h12Box),
    picker.el, empty, grid,
    h('p', { class: 'muted', style: 'font-size:13px' }, 'Clocks follow your device’s clock and the browser’s time zone database. Your list is saved in this browser only.'));
  build();
  loop();
  return () => clearTimeout(timer);
}
