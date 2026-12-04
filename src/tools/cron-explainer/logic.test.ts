import { describe, it, expect } from 'vitest';
import { parseCron, nextRuns, describeField, fromNow } from './logic';

const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
const runs = (e: string, now: Date, n = 5) => nextRuns(parseCron(e), now, n).map(fmt);
// Thursday 1 January 2026, 10:07:30 local time.
const NOW = new Date(2026, 0, 1, 10, 7, 30);

describe('cron next runs', () => {
  it('every 15 minutes in working hours on weekdays', () => {
    expect(runs('*/15 9-17 * * MON-FRI', NOW)).toEqual(['2026-01-01 10:15:00', '2026-01-01 10:30:00', '2026-01-01 10:45:00', '2026-01-01 11:00:00', '2026-01-01 11:15:00']);
    expect(runs('*/15 9-17 * * MON-FRI', new Date(2026, 0, 2, 17, 50))).toEqual(['2026-01-05 09:00:00', '2026-01-05 09:15:00', '2026-01-05 09:30:00', '2026-01-05 09:45:00', '2026-01-05 10:00:00']);
  });
  it('day of month OR day of week when both are set', () => {
    // 13th of the month or any Friday.
    expect(runs('0 0 13 * 5', NOW, 4)).toEqual(['2026-01-02 00:00:00', '2026-01-09 00:00:00', '2026-01-13 00:00:00', '2026-01-16 00:00:00']);
    // */2 starts with *, so it does not widen the match: odd days that are also Mondays.
    expect(runs('0 0 */2 * 1', NOW, 2)).toEqual(['2026-01-05 00:00:00', '2026-01-19 00:00:00']);
  });
  it('names, lists, sunday as 7, macros and leap days', () => {
    expect(runs('30 8 1 JAN,jul *', NOW, 2)).toEqual(['2026-07-01 08:30:00', '2027-01-01 08:30:00']);
    expect(runs('0 12 * * 7', NOW, 1)).toEqual(['2026-01-04 12:00:00']);
    expect(runs('@monthly', NOW, 1)).toEqual(['2026-02-01 00:00:00']);
    expect(runs('0 0 29 2 *', NOW, 2)).toEqual(['2028-02-29 00:00:00', '2032-02-29 00:00:00']);
  });
  it('six fields with seconds first', () => {
    expect(runs('*/20 * * * * *', NOW, 3)).toEqual(['2026-01-01 10:07:40', '2026-01-01 10:08:00', '2026-01-01 10:08:20']);
  });
  it('explains errors', () => {
    expect(() => parseCron('* * *')).toThrow('Expected 5 fields (minute, hour, day of month, month, day of week) or 6 with seconds first, but found 3.');
    expect(() => parseCron('75 * * * *')).toThrow('Minute must be between 0 and 59, found 75.');
    expect(() => parseCron('* * * FOO *')).toThrow('Month: "FOO" is not a number or a name like FEB.');
    expect(() => parseCron('0 0 L * *')).toThrow('Quartz extensions');
    expect(() => parseCron('* 5-2 * * *')).toThrow('Hour: the range 5-2 goes backwards. Write the smaller value first.');
    expect(() => parseCron('*/0 * * * *')).toThrow('Minute: the step in "*/0" must be a whole number above 0.');
    expect(() => parseCron('@reboot')).toThrow('@reboot runs once when the machine starts, so it has no next run times.');
  });
  it('describes fields and distance', () => {
    const c = parseCron('0 9 * 1-3 MON,FRI');
    expect(c.fields.map(describeField)).toEqual(['0', '9', 'every one', 'Jan, Feb, Mar', 'Mon, Fri']);
    expect(fromNow(new Date(2026, 0, 1, 13, 20), NOW)).toBe('in 3 h 12 min');
    expect(fromNow(new Date(2026, 0, 3, 13, 20), NOW)).toBe('in 2 d 3 h');
  });
});
