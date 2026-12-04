import { describe, it, expect } from 'vitest';
import { parseTimecode, formatTimecode, sumLines, realSeconds } from './logic';

describe('timecode', () => {
  it('parses and formats whole frames', () => {
    expect(parseTimecode('00:00:01:00', 24)).toBe(24);
    expect(parseTimecode('01:00:00:00', 25)).toBe(90000);
    expect(parseTimecode('10:12', 30)).toBe(312);
    expect(formatTimecode(90000, 25)).toBe('01:00:00:00');
    expect(formatTimecode(-25, 24)).toBe('-00:00:01:01');
  });
  it('rejects impossible values', () => {
    expect(parseTimecode('00:00:00:24', 24)).toBeNull();
    expect(parseTimecode('00:61:00:00', 24)).toBeNull();
    expect(parseTimecode('abc', 24)).toBeNull();
  });
  it('adds clips, takes away lines that start with a minus, and reports bad lines', () => {
    const r = sumLines('00:00:10:12\n00:00:05:12\n\n-00:00:01:00\nnope', 24);
    expect(formatTimecode(r.frames, 24)).toBe('00:00:15:00');
    expect(r.count).toBe(3);
    expect(r.bad).toEqual([5]);
  });
  it('gives real time for fractional rates', () => {
    expect(realSeconds(86400, 23.976)).toBeCloseTo(3603.6, 1);
  });
});
