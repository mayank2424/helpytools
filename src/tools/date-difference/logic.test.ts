import { describe, it, expect } from 'vitest';
import { parseDate, dayNumber, fromDayNumber, weekday, weekdayName, addMonths, addBusinessDays, businessDays, diffYmd, formatYmd, isoWeek, dayOfYear, parseHolidays, isLeap, formatLong, addDays } from './dates';
import { difference } from './logic';

const d = (s: string) => parseDate(s)!;

describe('dates', () => {
  it('parses only real dates', () => {
    expect(parseDate('2026-12-02')).toEqual({ y: 2026, m: 12, d: 2 });
    expect(parseDate('2026-02-29')).toBe(null);
    expect(parseDate('2024-02-29')).toEqual({ y: 2024, m: 2, d: 29 });
    expect(parseDate('2026-04-31')).toBe(null);
    expect(parseDate('hello')).toBe(null);
  });
  it('day numbers and weekdays', () => {
    expect(dayNumber(d('1970-01-01'))).toBe(0);
    expect(dayNumber(d('2026-12-02'))).toBe(20789);
    expect(fromDayNumber(20789)).toEqual({ y: 2026, m: 12, d: 2 });
    expect(weekdayName(d('2026-12-02'))).toBe('Wednesday');
    expect(weekday(d('2026-01-01'))).toBe(4);
    expect(weekdayName(d('2000-01-01'))).toBe('Saturday');
    expect(formatLong(d('1969-07-20'))).toBe('Sunday, 20 July 1969');
    expect(isLeap(1900)).toBe(false);
    expect(isLeap(2000)).toBe(true);
  });
  it('month addition clamps to month end', () => {
    expect(addMonths(d('2026-01-31'), 1)).toEqual({ y: 2026, m: 2, d: 28, clamped: true });
    expect(addMonths(d('2024-01-31'), 1)).toEqual({ y: 2024, m: 2, d: 29, clamped: true });
    expect(addMonths(d('2026-03-15'), -3)).toEqual({ y: 2025, m: 12, d: 15, clamped: false });
    expect(addMonths(d('2024-02-29'), 12)).toEqual({ y: 2025, m: 2, d: 28, clamped: true });
  });
  it('days across a DST change are whole days', () => {
    // US clocks change on 8 March 2026 and Europe on 29 March 2026: neither moves a calendar day.
    expect(dayNumber(d('2026-04-01')) - dayNumber(d('2026-03-01'))).toBe(31);
    expect(dayNumber(d('2026-11-02')) - dayNumber(d('2026-10-24'))).toBe(9);
    expect(addDays(d('2026-03-07'), 2)).toEqual({ y: 2026, m: 3, d: 9 });
  });
  it('calendar difference', () => {
    expect(diffYmd(d('2026-01-31'), d('2026-03-01'))).toEqual({ years: 0, months: 1, days: 1 });
    expect(diffYmd(d('1990-06-15'), d('2026-12-02'))).toEqual({ years: 36, months: 5, days: 17 });
    expect(diffYmd(d('2024-02-29'), d('2025-02-28'))).toEqual({ years: 1, months: 0, days: 0 });
    expect(diffYmd(d('2026-12-02'), d('2026-01-01'))).toEqual({ years: 0, months: 11, days: 1 });
    expect(formatYmd({ years: 1, months: 2, days: 3 })).toBe('1 year, 2 months and 3 days');
    expect(formatYmd({ years: 0, months: 0, days: 0 })).toBe('0 days');
    expect(formatYmd({ years: 2, months: 0, days: 1 })).toBe('2 years and 1 day');
  });
  it('business days', () => {
    // Mon 30 Nov 2026 to Mon 7 Dec 2026: Mon to Fri = 5.
    expect(businessDays(d('2026-11-30'), d('2026-12-07'))).toBe(5);
    expect(businessDays(d('2026-11-30'), d('2026-12-07'), true)).toBe(6);
    expect(businessDays(d('2026-01-01'), d('2027-01-01'))).toBe(261);
    const hol = parseHolidays('2026-12-25\n2026-12-26').days; // Friday and Saturday
    expect(businessDays(d('2026-12-21'), d('2026-12-28'), false, hol)).toBe(4);
    expect(businessDays(d('2026-12-07'), d('2026-11-30'))).toBe(-5);
    expect(addBusinessDays(d('2026-12-04'), 1)).toEqual({ y: 2026, m: 12, d: 7 });
    expect(addBusinessDays(d('2026-12-07'), -1)).toEqual({ y: 2026, m: 12, d: 4 });
    expect(addBusinessDays(d('2026-12-24'), 1, hol)).toEqual({ y: 2026, m: 12, d: 28 });
    expect(addBusinessDays(d('2026-12-02'), 10)).toEqual({ y: 2026, m: 12, d: 16 });
    expect(parseHolidays('2026-12-25, nope').bad).toEqual(['nope']);
  });
  it('ISO week and day of year', () => {
    expect(isoWeek(d('2026-12-02'))).toEqual({ week: 49, year: 2026 });
    expect(isoWeek(d('2027-01-01'))).toEqual({ week: 53, year: 2026 });
    expect(isoWeek(d('2026-01-01'))).toEqual({ week: 1, year: 2026 });
    expect(dayOfYear(d('2026-12-31'))).toBe(365);
    expect(dayOfYear(d('2024-12-31'))).toBe(366);
  });
});

describe('difference', () => {
  it('summarises a range', () => {
    const x = difference(d('2026-01-15'), d('2026-12-25'));
    expect([x.days, x.weeks, x.weekDays, x.months, x.businessDays, x.weekendDays, x.hours, x.reversed]).toEqual([344, 49, 1, 11, 246, 98, 8256, false]);
    expect(x.summary).toBe('344 days (11 months and 10 days)');
  });
  it('include end date and reversed ranges', () => {
    expect(difference(d('2026-01-01'), d('2026-01-02'), true).days).toBe(2);
    expect(difference(d('2026-01-01'), d('2026-01-31'), true).ymd).toEqual({ years: 0, months: 1, days: 0 });
    const r = difference(d('2026-12-25'), d('2026-01-15'));
    expect([r.days, r.reversed]).toEqual([-344, true]);
  });
});
