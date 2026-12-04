import { describe, it, expect } from 'vitest';
import { parseDate } from '../date-difference/dates';
import { age } from './logic';

const d = (s: string) => parseDate(s)!;

describe('age', () => {
  it('exact age and next birthday', () => {
    const a = age(d('1990-06-15'), d('2026-12-02'))!;
    expect(a.ymd).toEqual({ years: 36, months: 5, days: 17 });
    expect([a.totalMonths, a.totalWeeks, a.totalDays]).toEqual([437, 1902, 13319]);
    expect(a.bornOn).toBe('Friday');
    expect(a.nextBirthday).toEqual({ y: 2027, m: 6, d: 15 });
    expect([a.nextBirthdayWeekday, a.daysToBirthday, a.turning, a.isBirthday]).toEqual(['Tuesday', 195, 37, false]);
  });
  it('on the birthday itself', () => {
    const a = age(d('2000-12-02'), d('2026-12-02'))!;
    expect([a.ymd.years, a.daysToBirthday, a.turning, a.isBirthday]).toEqual([26, 0, 26, true]);
    expect(a.bornOn).toBe('Saturday');
  });
  it('leap day birthdays', () => {
    const a = age(d('2004-02-29'), d('2026-12-02'))!;
    expect(a.nextBirthday).toEqual({ y: 2027, m: 2, d: 28 });
    expect(a.ymd).toEqual({ years: 22, months: 9, days: 3 });
    const b = age(d('2004-02-29'), d('2028-01-10'))!;
    expect(b.nextBirthday).toEqual({ y: 2028, m: 2, d: 29 });
  });
  it('born after the date is rejected', () => {
    expect(age(d('2027-01-01'), d('2026-12-02'))).toBe(null);
  });
});
