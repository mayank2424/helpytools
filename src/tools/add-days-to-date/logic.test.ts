import { describe, it, expect } from 'vitest';
import { parseDate } from '../date-difference/dates';
import { shiftDate, parseAmount } from './logic';

const d = (s: string) => parseDate(s)!;

describe('shiftDate', () => {
  it('days and weeks', () => {
    expect(shiftDate(d('2026-12-02'), 30, 'days')).toEqual({ date: { y: 2027, m: 1, d: 1 }, clamped: false, calendarDays: 30 });
    expect(shiftDate(d('2026-12-02'), -90, 'days').date).toEqual({ y: 2026, m: 9, d: 3 });
    expect(shiftDate(d('2026-03-01'), 2, 'weeks').date).toEqual({ y: 2026, m: 3, d: 15 });
  });
  it('months and years clamp to month end', () => {
    expect(shiftDate(d('2026-01-31'), 1, 'months')).toEqual({ date: { y: 2026, m: 2, d: 28 }, clamped: true, calendarDays: 28 });
    expect(shiftDate(d('2026-12-02'), -12, 'months').date).toEqual({ y: 2025, m: 12, d: 2 });
    expect(shiftDate(d('2024-02-29'), 1, 'years')).toEqual({ date: { y: 2025, m: 2, d: 28 }, clamped: true, calendarDays: 365 });
  });
  it('business days skip weekends and holidays', () => {
    expect(shiftDate(d('2026-12-02'), 10, 'business')).toEqual({ date: { y: 2026, m: 12, d: 16 }, clamped: false, calendarDays: 14 });
    expect(shiftDate(d('2026-12-02'), -3, 'business').date).toEqual({ y: 2026, m: 11, d: 27 });
    expect(shiftDate(d('2026-12-24'), 1, 'business', new Set([20812])).date).toEqual({ y: 2026, m: 12, d: 28 });
  });
  it('parses amounts', () => {
    expect(parseAmount('30')).toBe(30);
    expect(parseAmount('-5')).toBe(-5);
    expect(parseAmount('1,000')).toBe(1000);
    expect(parseAmount('2.5')).toBe(null);
    expect(parseAmount('abc')).toBe(null);
  });
});
