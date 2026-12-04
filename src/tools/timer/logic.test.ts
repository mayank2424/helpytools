import { describe, it, expect } from 'vitest';
import { formatCountdown, remainingMs, durationFromParts, partsFromMs, describeLength } from './logic';

describe('formatCountdown', () => {
  it('formats minutes and hours', () => {
    expect(formatCountdown(65000)).toBe('01:05');
    expect(formatCountdown(300000)).toBe('05:00');
    expect(formatCountdown(3600000)).toBe('1:00:00');
    expect(formatCountdown(3723000)).toBe('1:02:03');
    expect(formatCountdown(36000000)).toBe('10:00:00');
  });
  it('rounds up partial seconds and never goes below zero', () => {
    expect(formatCountdown(299001)).toBe('05:00');
    expect(formatCountdown(299000)).toBe('04:59');
    expect(formatCountdown(1)).toBe('00:01');
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(-500)).toBe('00:00');
  });
});

describe('remainingMs', () => {
  it('derives time left from timestamps', () => {
    const start = 1_700_000_000_000;
    const end = start + 5 * 60_000;
    expect(remainingMs(end, start)).toBe(300000);
    // A background tab that slept for 4 minutes 30 seconds still shows the right time.
    expect(remainingMs(end, start + 270_000)).toBe(30000);
    expect(remainingMs(end, end + 10)).toBe(0);
  });
});

describe('durationFromParts', () => {
  it('converts fields', () => {
    expect(durationFromParts('1', '2', '3')).toEqual({ ms: 3723000 });
    expect(durationFromParts('', '5', '')).toEqual({ ms: 300000 });
    expect(durationFromParts(0, 90, 0)).toEqual({ ms: 5400000 });
  });
  it('rejects bad input with a sentence', () => {
    expect(durationFromParts('0', '0', '0')).toEqual({ error: 'Set a time longer than zero.' });
    expect(durationFromParts('a', '1', '0')).toEqual({ error: 'Use whole numbers for hours, minutes and seconds.' });
    expect(durationFromParts('0', '-1', '0')).toEqual({ error: 'Use whole numbers for hours, minutes and seconds.' });
    expect(durationFromParts('101', '0', '0')).toEqual({ error: 'The longest timer is 100 hours.' });
  });
});

describe('parts and descriptions', () => {
  it('partsFromMs', () => expect(partsFromMs(3723000)).toEqual({ h: 1, m: 2, s: 3 }));
  it('describeLength', () => {
    expect(describeLength(90000)).toBe('1 min 30 s');
    expect(describeLength(3600000)).toBe('1 h');
    expect(describeLength(1500000)).toBe('25 min');
  });
});
