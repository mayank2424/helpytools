import type { ToolContext } from '../../kit/types';
import { h, field, input, select, textarea, checkbox, button, announce, debounce, copyButton } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { allZones, localZone, wallIn, cityOf } from '../time-zone-converter/zones';
import { parseDate, isoDate, addDays, formatLong } from '../date-difference/dates';
import { buildIcs, validate, googleLink, icsName, type EventInput, type Repeat } from './logic';

const css = `
.ev-ce__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 12px; align-items: end; }
.ev-ce .textarea { min-height: 96px; font-family: var(--sans); font-size: 15px; }
.ev-ce__when { font: 600 18px/1.4 var(--mono); }
.ev-ce__ics { max-height: 320px; font-size: 12.5px; }
`;

const REMINDERS = [
  { value: '', label: 'No reminder' }, { value: '0', label: 'At the start' }, { value: '5', label: '5 minutes before' },
  { value: '10', label: '10 minutes before' }, { value: '15', label: '15 minutes before' }, { value: '30', label: '30 minutes before' },
  { value: '60', label: '1 hour before' }, { value: '120', label: '2 hours before' }, { value: '1440', label: '1 day before' }, { value: '10080', label: '1 week before' },
];

const uuid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

export function mount(root: HTMLElement, ctx: ToolContext) {
  const here = localZone();
  const t = wallIn(here, Date.now());
  const tomorrow = addDays({ y: t.y, m: t.m, d: t.d }, 1);
  const title = input({ type: 'text', value: 'Team sync', autocomplete: 'off', 'data-ce-title': '' });
  const location = input({ type: 'text', value: '', placeholder: 'Room, address or video link', autocomplete: 'off', 'data-ce-location': '' });
  const desc = textarea({ rows: 3, placeholder: 'Agenda, notes or a link', 'data-ce-desc': '' });
  const allDay = checkbox('All day', false, () => { syncAllDay(); render(); });
  const sDate = input({ type: 'date', value: isoDate(tomorrow), 'data-ce-sdate': '' });
  const sTime = input({ type: 'time', value: '10:00', step: '60', 'data-ce-stime': '' });
  const eDate = input({ type: 'date', value: isoDate(tomorrow), 'data-ce-edate': '' });
  const eTime = input({ type: 'time', value: '10:30', step: '60', 'data-ce-etime': '' });
  const zones = allZones();
  if (!zones.includes(here)) zones.unshift(here);
  const zone = select(zones.map((z) => ({ value: z, label: z === here ? `${z} (your zone)` : z })), here, () => render());
  zone.setAttribute('data-ce-zone', '');
  const reminder = select(REMINDERS, '15', () => render());
  const repeat = select([{ value: 'none', label: 'Does not repeat' }, { value: 'DAILY', label: 'Every day' }, { value: 'WEEKLY', label: 'Every week' }, { value: 'MONTHLY', label: 'Every month' }, { value: 'YEARLY', label: 'Every year' }], 'none', () => { countField.hidden = repeat.value === 'none'; render(); });
  const count = input({ type: 'number', min: '0', max: '1000', step: '1', value: '10', inputmode: 'numeric' });
  const countField = field('Times (0 for no end)', count);
  countField.hidden = true;
  const timeFields = [field('Start time', sTime), field('End time', eTime), field('Time zone', zone)];
  const syncAllDay = () => timeFields.forEach((f) => (f.hidden = allDay.input.checked));

  const when = h('p', { class: 'ev-ce__when', 'data-ce-when': '' });
  const ics = h('pre', { class: 'out ev-ce__ics', 'data-ce-ics': '', tabindex: '0', 'aria-label': 'Calendar file preview' });
  const gLink = h('a', { class: 'btn btn--ghost', target: '_blank', rel: 'noopener noreferrer', 'data-ce-google': '' }, 'Add to Google Calendar');
  const make = button('Create .ics file', () => create(), '', { 'data-ce-make': '' });
  let uid = `${uuid()}@helpytools.site`;
  let text = '';
  const copy = copyButton(() => text, 'Copy .ics text');

  function readInput(): EventInput | string {
    const sd = parseDate(sDate.value), ed = parseDate(eDate.value);
    if (!sd) return 'Pick a valid start date.';
    if (!ed) return 'Pick a valid end date.';
    const tm = (v: string) => { const m = /^(\d{2}):(\d{2})/.exec(v); return m ? { h: +m[1], mi: +m[2] } : null; };
    const st = tm(sTime.value), et = tm(eTime.value);
    if (!allDay.input.checked && (!st || !et)) return 'Pick a start and end time, or tick All day.';
    const n = Number(count.value);
    return {
      title: title.value, location: location.value, description: desc.value, allDay: allDay.input.checked,
      start: { ...sd, ...(st || {}) }, end: { ...ed, ...(et || {}) }, zone: zone.value,
      reminder: reminder.value === '' ? null : Number(reminder.value), repeat: repeat.value as Repeat,
      count: Number.isFinite(n) ? n : -1, uid, now: Date.now(),
    };
  }

  function render(): EventInput | null {
    const e = readInput();
    if (typeof e === 'string') { ctx.error(e); make.disabled = true; return null; }
    const v = validate(e);
    if (!v.ok) { ctx.error(v.error); make.disabled = true; gLink.removeAttribute('href'); return null; }
    ctx.error(null); make.disabled = false;
    text = buildIcs(e);
    ics.textContent = text;
    gLink.href = googleLink(e);
    const sd = e.start, ed = e.end;
    const hm = (x: { h?: number; mi?: number }) => `${String(x.h ?? 0).padStart(2, '0')}:${String(x.mi ?? 0).padStart(2, '0')}`;
    when.textContent = e.allDay
      ? (isoDate(sd) === isoDate(ed) ? `${formatLong(sd)}, all day` : `${formatLong(sd)} to ${formatLong(ed)}, all day`)
      : `${formatLong(sd)}, ${hm(sd)} to ${isoDate(sd) === isoDate(ed) ? '' : `${formatLong(ed)}, `}${hm(ed)} (${cityOf(e.zone)} time)`;
    return e;
  }

  function create() {
    const e = render();
    if (!e) return;
    ctx.reset();
    const file = makeFile(text, icsName(e.title), 'text/calendar');
    ctx.emitResult({ files: [file], summary: `${e.title.trim()}: ${when.textContent}. Open the file to add it to Apple Calendar, Outlook or Google Calendar.` });
    ctx.statement({
      title: 'Calendar event statement',
      lines: [
        { label: 'Event', value: e.title.trim().slice(0, 28) }, { label: 'When', value: e.allDay ? 'All day' : `${String(e.start.h).padStart(2, '0')}:${String(e.start.mi).padStart(2, '0')} ${cityOf(e.zone)}` },
        { label: 'Date', value: isoDate(e.start) }, { label: 'Repeats', value: e.repeat === 'none' ? 'No' : `${e.repeat.toLowerCase()}${e.count ? `, ${e.count} times` : ''}` },
        { label: 'Reminder', value: REMINDERS.find((r) => r.value === reminder.value)!.label },
      ],
      total: { label: 'FILE', value: formatBytes(file.size) },
      note: 'iCalendar file (RFC 5545), made on this device.',
    });
    announce('Calendar file ready.');
    uid = `${uuid()}@helpytools.site`;
  }

  const onInput = debounce(() => render(), 100);
  for (const el of [title, location, desc, sDate, sTime, eDate, eTime, count]) el.addEventListener('input', onInput);
  // Keep the end after the start when the start moves forward.
  sDate.addEventListener('change', () => { if (eDate.value < sDate.value) { eDate.value = sDate.value; render(); } });

  root.append(h('style', null, css), h('div', { class: 'ev-ce stack', style: 'gap:18px' },
    h('div', { class: 'panel stack' },
      field('Title', title), field('Location', location), field('Description', desc), allDay,
      h('div', { class: 'ev-ce__grid' }, field('Start date', sDate), timeFields[0], field('End date', eDate), timeFields[1]),
      h('div', { class: 'ev-ce__grid' }, timeFields[2], field('Reminder', reminder), field('Repeat', repeat), countField)),
    h('section', { class: 'panel stack', 'aria-labelledby': 'ev-ce-out' },
      h('h2', { id: 'ev-ce-out', class: 'label' }, 'Your event'), when,
      h('div', { class: 'row' }, make, gLink, copy),
      h('p', { class: 'muted', style: 'font-size:13px' }, 'The .ics file is made on this device and works with Apple Calendar, Outlook and Google Calendar. The Google Calendar button opens Google’s site with these details filled in, so only use it if you are happy to share them with Google.'),
      ics)));
  syncAllDay();
  render();
}
