import { describe, it, expect } from 'vitest';
import { canonicalZone, allZones, offsetMinutes, zonedToInstant, wallIn, formatOffset, formatRelative, isDst, observesDst, transitions, resolveZone, searchZones, parseLocalInput, toLocalInput, cityOf } from './zones';
import { convertTime, rowsToText } from './logic';

const iso = (t: number) => new Date(t).toISOString();

describe('zone offsets', () => {
  it('fixed and half hour zones', () => {
    expect(offsetMinutes('Asia/Kolkata', Date.UTC(2026, 0, 1))).toBe(330);
    expect(offsetMinutes('Asia/Kathmandu', Date.UTC(2026, 0, 1))).toBe(345);
    expect(offsetMinutes('UTC', Date.UTC(2026, 6, 1))).toBe(0);
  });
  it('New York winter and summer', () => {
    expect(offsetMinutes('America/New_York', Date.UTC(2026, 0, 15))).toBe(-300);
    expect(offsetMinutes('America/New_York', Date.UTC(2026, 6, 15))).toBe(-240);
    expect(isDst('America/New_York', Date.UTC(2026, 6, 15))).toBe(true);
    expect(isDst('America/New_York', Date.UTC(2026, 0, 15))).toBe(false);
    expect(observesDst('Asia/Kolkata', Date.UTC(2026, 0, 15))).toBe(false);
  });
  it('southern hemisphere DST is in January', () => {
    expect(isDst('Australia/Sydney', Date.UTC(2026, 0, 15))).toBe(true);
    expect(isDst('Australia/Sydney', Date.UTC(2026, 6, 15))).toBe(false);
  });
  it('formats offsets', () => {
    expect(formatOffset(330)).toBe('UTC+5:30');
    expect(formatOffset(-240)).toBe('UTC-4');
    expect(formatOffset(0)).toBe('UTC');
    expect(formatRelative(570)).toBe('+9:30 h');
    expect(formatRelative(-300)).toBe('-5 h');
    expect(formatRelative(0)).toBe('same time');
  });
});

describe('wall time to instant across DST', () => {
  it('normal times', () => {
    expect(iso(zonedToInstant('Asia/Kolkata', { y: 2026, m: 12, d: 2, h: 14, mi: 30 }))).toBe('2026-12-02T09:00:00.000Z');
    expect(iso(zonedToInstant('Europe/London', { y: 2026, m: 7, d: 1, h: 9, mi: 0 }))).toBe('2026-07-01T08:00:00.000Z');
  });
  it('spring forward gap moves forward (New York, 8 Mar 2026)', () => {
    const t = zonedToInstant('America/New_York', { y: 2026, m: 3, d: 8, h: 2, mi: 30 });
    expect(iso(t)).toBe('2026-03-08T07:30:00.000Z');
    const w = wallIn('America/New_York', t);
    expect([w.h, w.mi]).toEqual([3, 30]);
  });
  it('fall back overlap picks the earlier time (New York, 1 Nov 2026)', () => {
    expect(iso(zonedToInstant('America/New_York', { y: 2026, m: 11, d: 1, h: 1, mi: 30 }))).toBe('2026-11-01T05:30:00.000Z');
  });
  it('finds 2026 transitions to the minute', () => {
    const ny = transitions('America/New_York', Date.UTC(2026, 0, 1), Date.UTC(2027, 0, 1));
    expect(ny.map((x) => [iso(x.at), x.from, x.to])).toEqual([['2026-03-08T07:00:00.000Z', -300, -240], ['2026-11-01T06:00:00.000Z', -240, -300]]);
    const lon = transitions('Europe/London', Date.UTC(2026, 0, 1), Date.UTC(2027, 0, 1));
    expect(lon.map((x) => iso(x.at))).toEqual(['2026-03-29T01:00:00.000Z', '2026-10-25T01:00:00.000Z']);
    const syd = transitions('Australia/Sydney', Date.UTC(2026, 0, 1), Date.UTC(2027, 0, 1));
    expect(syd.map((x) => [iso(x.at), x.to])).toEqual([['2026-04-04T16:00:00.000Z', 600], ['2026-10-03T16:00:00.000Z', 660]]);
    expect(transitions('Asia/Kolkata', Date.UTC(2026, 0, 1), Date.UTC(2027, 0, 1))).toEqual([]);
  });
});

describe('search and parsing', () => {
  it('resolves cities, zones and labels', () => {
    expect(resolveZone('Mumbai')).toBe('Asia/Kolkata');
    expect(resolveZone('san francisco')).toBe('America/Los_Angeles');
    expect(resolveZone('Europe/Paris')).toBe('Europe/Paris');
    expect(resolveZone('Tokyo (Asia/Tokyo)')).toBe('Asia/Tokyo');
    expect(resolveZone('Lisbon')).toBe('Europe/Lisbon');
    expect(resolveZone('zzzzqq')).toBe(null);
    expect(resolveZone('  ')).toBe(null);
  });
  it('search ranks prefix matches first', () => {
    expect(searchZones('syd')[0].zone).toBe('Australia/Sydney');
    expect(searchZones('kolkata').some((o) => o.zone === 'Asia/Kolkata')).toBe(true);
  });
  it('parses datetime-local values', () => {
    expect(parseLocalInput('2026-12-02T14:05')).toEqual({ y: 2026, m: 12, d: 2, h: 14, mi: 5, s: 0 });
    expect(parseLocalInput('2026-13-02T14:05')).toBe(null);
    expect(parseLocalInput('nope')).toBe(null);
    expect(toLocalInput({ y: 2026, m: 3, d: 8, h: 2, mi: 30 })).toBe('2026-03-08T02:30');
    expect(cityOf('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
  });
});

describe('zone names', () => {
  it('maps old names to current ones', () => {
    expect(canonicalZone('Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(canonicalZone('Etc/UTC')).toBe('UTC');
    expect(canonicalZone('Europe/Paris')).toBe('Europe/Paris');
    expect(resolveZone('Asia/Calcutta')).toBe('Asia/Kolkata');
    const all = allZones();
    expect(all[0]).toBe('UTC');
    expect(all.includes('Asia/Calcutta')).toBe(false);
    expect(all.includes('Asia/Kolkata')).toBe(true);
  });
});

describe('convertTime', () => {
  it('converts 9:00 in New York on 2 Dec 2026', () => {
    const r = convertTime('America/New_York', { y: 2026, m: 12, d: 2, h: 9, mi: 0 }, ['Asia/Kolkata', 'Asia/Tokyo', 'Pacific/Honolulu']);
    expect(iso(r.instant)).toBe('2026-12-02T14:00:00.000Z');
    expect(r.rows.map((x) => [x.time, x.day, x.offset, x.relative, x.dayShift, x.dst])).toEqual([
      ['19:30', 'Wed 2 Dec 2026', 'UTC+5:30', '+10:30 h', 0, 'none'],
      ['23:00', 'Wed 2 Dec 2026', 'UTC+9', '+14 h', 0, 'none'],
      ['04:00', 'Wed 2 Dec 2026', 'UTC-10', '-5 h', 0, 'none'],
    ]);
    expect(rowsToText(r.rows.slice(0, 1))).toBe('Kolkata: 19:30, Wed 2 Dec 2026 (UTC+5:30)');
  });
  it('shows the day shift and 12 hour times', () => {
    const r = convertTime('Asia/Tokyo', { y: 2026, m: 7, d: 1, h: 8, mi: 15 }, ['America/Los_Angeles'], true);
    expect([r.rows[0].time, r.rows[0].dayShift, r.rows[0].dst]).toEqual(['4:15 pm', -1, 'on']);
  });
});
