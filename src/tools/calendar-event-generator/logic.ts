/** iCalendar (RFC 5545) event files and Google Calendar links. No DOM, unit tested. */
import { zonedToInstant, transitions, offsetMinutes, zoneAbbr, pad2, type WallTime } from '../time-zone-converter/zones';
import { addDays, type CalDate } from '../date-difference/dates';

export type Repeat = 'none' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface EventInput {
  title: string;
  location?: string;
  description?: string;
  url?: string;
  allDay: boolean;
  start: CalDate & { h?: number; mi?: number };
  end: CalDate & { h?: number; mi?: number };
  /** IANA zone for timed events. "UTC" writes times with a Z. */
  zone: string;
  /** Minutes before the start, or null for no reminder. */
  reminder: number | null;
  repeat: Repeat;
  /** Number of occurrences when repeating (0 means no end). */
  count: number;
  uid: string;
  /** DTSTAMP instant. */
  now: number;
}

/** Escape TEXT values: backslash, semicolon, comma and newlines (RFC 5545 section 3.3.11). */
export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

/** Fold a content line at 75 octets, never splitting a UTF-8 character (RFC 5545 section 3.1). */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = out.length ? 74 : 75; // continuation lines start with a space
    if (bytes + b > limit) { out.push(cur); cur = ''; bytes = 0; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const ymd = (c: CalDate) => `${String(c.y).padStart(4, '0')}${pad2(c.m)}${pad2(c.d)}`;
const local = (w: WallTime) => `${String(w.y).padStart(4, '0')}${pad2(w.m)}${pad2(w.d)}T${pad2(w.h)}${pad2(w.mi)}00`;
export function utcStamp(t: number): string {
  const d = new Date(t);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
}
const offsetStr = (min: number) => `${min < 0 ? '-' : '+'}${pad2(Math.floor(Math.abs(min) / 60))}${pad2(Math.abs(min) % 60)}`;

/**
 * VTIMEZONE built from the browser's time zone data: one observance per offset change from a year before
 * the event to three years after (each with a fixed onset), or a single STANDARD block for zones without DST.
 */
export function vtimezone(zone: string, around: number): string[] {
  const y = new Date(around).getUTCFullYear();
  const from = Date.UTC(y - 1, 0, 1), to = Date.UTC(y + 3, 0, 1);
  const tr = transitions(zone, from, to);
  const lines = ['BEGIN:VTIMEZONE', `TZID:${zone}`];
  if (!tr.length) {
    const off = offsetMinutes(zone, around);
    lines.push('BEGIN:STANDARD', 'DTSTART:19700101T000000', `TZOFFSETFROM:${offsetStr(off)}`, `TZOFFSETTO:${offsetStr(off)}`);
    const abbr = zoneAbbr(zone, around);
    if (abbr && !/^GMT[+-]/.test(abbr)) lines.push(`TZNAME:${abbr}`);
    lines.push('END:STANDARD');
  } else {
    for (const t of tr) {
      const kind = t.to > t.from ? 'DAYLIGHT' : 'STANDARD';
      const onset = new Date(t.at + t.from * 60000);
      const w = { y: onset.getUTCFullYear(), m: onset.getUTCMonth() + 1, d: onset.getUTCDate(), h: onset.getUTCHours(), mi: onset.getUTCMinutes() };
      lines.push(`BEGIN:${kind}`, `DTSTART:${local(w)}`, `TZOFFSETFROM:${offsetStr(t.from)}`, `TZOFFSETTO:${offsetStr(t.to)}`);
      const abbr = zoneAbbr(zone, t.at);
      if (abbr && !/^GMT[+-]/.test(abbr)) lines.push(`TZNAME:${abbr}`);
      lines.push(`END:${kind}`);
    }
  }
  lines.push('END:VTIMEZONE');
  return lines;
}

export interface Validated { ok: true; startInstant: number; endInstant: number }
export type Check = Validated | { ok: false; error: string };

export function validate(e: EventInput): Check {
  if (!e.title.trim()) return { ok: false, error: 'Give the event a title.' };
  if (e.allDay) {
    const s = Date.UTC(e.start.y, e.start.m - 1, e.start.d), en = Date.UTC(e.end.y, e.end.m - 1, e.end.d);
    if (en < s) return { ok: false, error: 'The end date is before the start date.' };
    return { ok: true, startInstant: s, endInstant: en + 86400000 };
  }
  const s = zonedToInstant(e.zone, { ...e.start, h: e.start.h ?? 0, mi: e.start.mi ?? 0 });
  const en = zonedToInstant(e.zone, { ...e.end, h: e.end.h ?? 0, mi: e.end.mi ?? 0 });
  if (en <= s) return { ok: false, error: 'The event must end after it starts.' };
  if (e.repeat !== 'none' && (!Number.isInteger(e.count) || e.count < 0 || e.count > 1000)) return { ok: false, error: 'Repeat between 1 and 1000 times, or 0 for no end.' };
  return { ok: true, startInstant: s, endInstant: en };
}

/** The .ics text with CRLF line endings. */
export function buildIcs(e: EventInput): string {
  const v = validate(e);
  if (!v.ok) throw new Error(v.error);
  const L: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HelpyTools//Calendar event generator//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  const utc = e.zone === 'UTC' || e.zone === 'Etc/UTC';
  if (!e.allDay && !utc) L.push(...vtimezone(e.zone, v.startInstant));
  L.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${utcStamp(e.now)}`);
  if (e.allDay) {
    L.push(`DTSTART;VALUE=DATE:${ymd(e.start)}`, `DTEND;VALUE=DATE:${ymd(addDays(e.end, 1))}`);
  } else if (utc) {
    L.push(`DTSTART:${utcStamp(v.startInstant)}`, `DTEND:${utcStamp(v.endInstant)}`);
  } else {
    L.push(`DTSTART;TZID=${e.zone}:${local({ ...e.start, h: e.start.h ?? 0, mi: e.start.mi ?? 0 })}`, `DTEND;TZID=${e.zone}:${local({ ...e.end, h: e.end.h ?? 0, mi: e.end.mi ?? 0 })}`);
  }
  L.push(`SUMMARY:${escapeText(e.title.trim())}`);
  if (e.location?.trim()) L.push(`LOCATION:${escapeText(e.location.trim())}`);
  if (e.description?.trim()) L.push(`DESCRIPTION:${escapeText(e.description.trim())}`);
  if (e.url?.trim()) L.push(`URL:${e.url.trim()}`);
  if (e.repeat !== 'none') L.push(`RRULE:FREQ=${e.repeat}${e.count ? `;COUNT=${e.count}` : ''}`);
  if (e.reminder !== null) {
    L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.title.trim())}`, `TRIGGER:${durationBefore(e.reminder)}`, 'END:VALARM');
  }
  L.push('END:VEVENT', 'END:VCALENDAR');
  return L.map(foldLine).join('\r\n') + '\r\n';
}

/** 15 -> "-PT15M", 60 -> "-PT1H", 1440 -> "-P1D", 0 -> "PT0M" (at the start). */
export function durationBefore(min: number): string {
  if (min === 0) return 'PT0M';
  if (min % 1440 === 0) return `-P${min / 1440}D`;
  if (min % 60 === 0) return `-PT${min / 60}H`;
  return `-PT${min}M`;
}

/** Google Calendar "add event" link (it opens Google's site with the fields filled in). */
export function googleLink(e: EventInput): string {
  const p = new URLSearchParams();
  p.set('action', 'TEMPLATE');
  p.set('text', e.title.trim());
  if (e.allDay) p.set('dates', `${ymd(e.start)}/${ymd(addDays(e.end, 1))}`);
  else {
    p.set('dates', `${local({ ...e.start, h: e.start.h ?? 0, mi: e.start.mi ?? 0 })}/${local({ ...e.end, h: e.end.h ?? 0, mi: e.end.mi ?? 0 })}`);
    p.set('ctz', e.zone);
  }
  if (e.description?.trim()) p.set('details', e.description.trim());
  if (e.location?.trim()) p.set('location', e.location.trim());
  if (e.repeat !== 'none') p.set('recur', `RRULE:FREQ=${e.repeat}${e.count ? `;COUNT=${e.count}` : ''}`);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** File name from the title: "Team sync" -> "team-sync.ics". */
export function icsName(title: string): string {
  const s = title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return `${s || 'event'}.ics`;
}
