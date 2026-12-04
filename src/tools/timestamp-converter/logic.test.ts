import { describe, it, expect } from 'vitest';
import { toMs, detectUnit, formatIn, isoUtc, isoLocal, relative, parseDate } from './logic';

describe('timestamp converter', () => {
  it('detects units by length', () => {
    expect(detectUnit('1767225600')).toBe('s');
    expect(detectUnit('1767225600000')).toBe('ms');
    expect(detectUnit('1767225600000000')).toBe('us');
    expect(detectUnit('1767225600000000000')).toBe('ns');
  });
  it('converts every unit to ms', () => {
    expect(toMs('1767225600')).toEqual({ ms: 1767225600000, unit: 's' });
    expect(toMs('1767225600123')).toEqual({ ms: 1767225600123, unit: 'ms' });
    expect(toMs('1767225600123456')).toEqual({ ms: 1767225600123.456, unit: 'us' });
    expect(toMs('1767225600123456789')).toEqual({ ms: 1767225600123.457, unit: 'ns' });
    expect(toMs('1,767,225,600')).toEqual({ ms: 1767225600000, unit: 's' });
    expect(toMs('-86400')).toEqual({ ms: -86400000, unit: 's' });
    expect(toMs('42', 'ms')).toEqual({ ms: 42, unit: 'ms' });
  });
  it('rejects junk and out of range', () => {
    expect(() => toMs('abc')).toThrow('"abc" is not a number.');
    expect(() => toMs('99999999999999', 's')).toThrow('outside the range');
  });
  it('formats', () => {
    expect(isoUtc(1767225600000)).toBe('2026-01-01T00:00:00.000Z');
    expect(formatIn(1767225600000, 'UTC')).toBe('Thu, 2026-01-01 00:00:00 GMT');
    expect(formatIn(1767225600000, 'Asia/Kolkata')).toBe('Thu, 2026-01-01 05:30:00 GMT+5:30');
    expect(formatIn(1767225600123, 'UTC')).toBe('Thu, 2026-01-01 00:00:00.123 GMT');
    expect(isoLocal(1767225600000, 330)).toBe('2026-01-01T05:30:00+05:30');
    expect(isoLocal(1767225600000, -300)).toBe('2025-12-31T19:00:00-05:00');
    expect(isoLocal(1767225600000, 0)).toBe('2026-01-01T00:00:00Z');
  });
  it('relative time', () => {
    const now = 1767225600000;
    expect(relative(now, now)).toBe('just now');
    expect(relative(now + 3 * 3600e3, now)).toBe('in 3 hours');
    expect(relative(now - 86400e3, now)).toBe('1 day ago');
    expect(relative(now - 400 * 86400e3, now)).toBe('1 year ago');
    expect(relative(now + 45e3, now)).toBe('in 45 seconds');
  });
  it('parses typed dates', () => {
    expect(parseDate('2026-01-01T00:00:00Z', 'local')).toBe(1767225600000);
    expect(parseDate('2026-01-01 05:30', 'utc')).toBe(1767245400000);
    expect(parseDate('2026-01-01T05:30:00+05:30', 'local')).toBe(1767225600000);
    expect(parseDate('2026-01-01', 'utc')).toBe(1767225600000);
    expect(parseDate('Thu, 01 Jan 2026 00:00:00 GMT', 'local')).toBe(1767225600000);
    expect(() => parseDate('2026-13-01', 'utc')).toThrow('is not a real date or time');
    expect(() => parseDate('next tuesday', 'utc')).toThrow('Could not read "next tuesday" as a date.');
  });
});
