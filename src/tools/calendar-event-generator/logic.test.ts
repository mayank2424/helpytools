import { describe, it, expect } from 'vitest';
import { buildIcs, escapeText, foldLine, vtimezone, durationBefore, googleLink, icsName, validate, type EventInput } from './logic';

const base: EventInput = {
  title: 'Team sync', location: 'Room 4, 2nd floor', description: 'Agenda:\nplans; budget', allDay: false,
  start: { y: 2026, m: 12, d: 10, h: 9, mi: 30 }, end: { y: 2026, m: 12, d: 10, h: 10, mi: 15 },
  zone: 'UTC', reminder: 15, repeat: 'none', count: 0, uid: 'abc-123@fnrow.com', now: Date.UTC(2026, 11, 2, 12, 0, 0),
};

describe('ics text rules', () => {
  it('escapes TEXT values', () => {
    expect(escapeText('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne');
  });
  it('folds at 75 octets without splitting characters', () => {
    const long = `SUMMARY:${'x'.repeat(100)}`;
    const f = foldLine(long).split('\r\n');
    expect(f.map((l) => new TextEncoder().encode(l).length)).toEqual([75, 34]);
    expect(f[1].startsWith(' ')).toBe(true);
    const uni = foldLine(`SUMMARY:${'€'.repeat(40)}`).split('\r\n');
    expect(uni.every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(uni.join('').replace(/^SUMMARY:| /g, '')).toBe('€'.repeat(40));
    expect(foldLine('SHORT:1')).toBe('SHORT:1');
  });
  it('reminder durations', () => {
    expect([0, 5, 15, 60, 90, 1440, 2880].map(durationBefore)).toEqual(['PT0M', '-PT5M', '-PT15M', '-PT1H', '-PT90M', '-P1D', '-P2D']);
  });
});

describe('buildIcs', () => {
  it('UTC event, exact output', () => {
    expect(buildIcs(base)).toBe([
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HelpyTools//Calendar event generator//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', 'UID:abc-123@fnrow.com', 'DTSTAMP:20261202T120000Z', 'DTSTART:20261210T093000Z', 'DTEND:20261210T101500Z',
      'SUMMARY:Team sync', 'LOCATION:Room 4\\, 2nd floor', 'DESCRIPTION:Agenda:\\nplans\\; budget',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Team sync', 'TRIGGER:-PT15M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR', '',
    ].join('\r\n'));
  });
  it('all day events end the day after (exclusive)', () => {
    const ics = buildIcs({ ...base, allDay: true, start: { y: 2026, m: 12, d: 24 }, end: { y: 2026, m: 12, d: 26 }, reminder: null, repeat: 'YEARLY', count: 0 });
    expect(ics).toContain('\r\nDTSTART;VALUE=DATE:20261224\r\nDTEND;VALUE=DATE:20261227\r\n');
    expect(ics).toContain('\r\nRRULE:FREQ=YEARLY\r\n');
    expect(ics).not.toContain('VALARM');
    expect(ics).not.toContain('VTIMEZONE');
  });
  it('zoned event carries TZID and a matching VTIMEZONE', () => {
    const ics = buildIcs({ ...base, zone: 'America/New_York', repeat: 'WEEKLY', count: 10, reminder: 1440 });
    expect(ics).toContain('\r\nDTSTART;TZID=America/New_York:20261210T093000\r\nDTEND;TZID=America/New_York:20261210T101500\r\n');
    expect(ics).toContain('\r\nRRULE:FREQ=WEEKLY;COUNT=10\r\n');
    expect(ics).toContain('\r\nTRIGGER:-P1D\r\n');
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:America/New_York\r\n');
    expect(ics).toContain('BEGIN:DAYLIGHT\r\nDTSTART:20260308T020000\r\nTZOFFSETFROM:-0500\r\nTZOFFSETTO:-0400\r\nTZNAME:EDT\r\nEND:DAYLIGHT');
    expect(ics).toContain('BEGIN:STANDARD\r\nDTSTART:20261101T020000\r\nTZOFFSETFROM:-0400\r\nTZOFFSETTO:-0500\r\nTZNAME:EST\r\nEND:STANDARD');
  });
  it('zones without DST get one STANDARD block', () => {
    expect(vtimezone('Asia/Kolkata', Date.UTC(2026, 11, 10))).toEqual(['BEGIN:VTIMEZONE', 'TZID:Asia/Kolkata', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0530', 'TZOFFSETTO:+0530', 'END:STANDARD', 'END:VTIMEZONE']);
    expect(vtimezone('Europe/London', Date.UTC(2026, 11, 10)).filter((l) => l === 'BEGIN:DAYLIGHT').length).toBe(4);
  });
  it('validates', () => {
    expect(validate({ ...base, title: ' ' })).toEqual({ ok: false, error: 'Give the event a title.' });
    expect(validate({ ...base, end: { ...base.start } })).toEqual({ ok: false, error: 'The event must end after it starts.' });
    expect(validate({ ...base, allDay: true, end: { y: 2026, m: 12, d: 9 } })).toEqual({ ok: false, error: 'The end date is before the start date.' });
    expect(() => buildIcs({ ...base, title: '' })).toThrow('Give the event a title.');
  });
});

describe('links and names', () => {
  it('google calendar link', () => {
    expect(googleLink({ ...base, zone: 'Europe/London', description: '', location: '' })).toBe('https://calendar.google.com/calendar/render?action=TEMPLATE&text=Team+sync&dates=20261210T093000%2F20261210T101500&ctz=Europe%2FLondon');
    expect(googleLink({ ...base, allDay: true, start: { y: 2026, m: 12, d: 24 }, end: { y: 2026, m: 12, d: 24 }, description: '', location: '', repeat: 'WEEKLY', count: 3 })).toBe('https://calendar.google.com/calendar/render?action=TEMPLATE&text=Team+sync&dates=20261224%2F20261225&recur=RRULE%3AFREQ%3DWEEKLY%3BCOUNT%3D3');
  });
  it('file names', () => {
    expect(icsName('Team sync: Q1 plans!')).toBe('team-sync-q1-plans.ics');
    expect(icsName('Café')).toBe('cafe.ics');
    expect(icsName('***')).toBe('event.ics');
  });
});
