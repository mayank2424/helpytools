import { describe, it, expect } from 'vitest';
import { percentOf, whatPercent, percentChange, wholeFromPart, beforeChange, applyChange, parseNum, fmt } from './logic';

describe('percentages', () => {
  it('X% of Y', () => {
    expect(percentOf(15, 80)).toBe(12);
    expect(percentOf(17.5, 240)).toBe(42);
    expect(percentOf(0.1, 3)).toBe(0.003);
  });
  it('what percent', () => {
    expect(whatPercent(30, 120)).toBe(25);
    expect(whatPercent(1, 3)).toBe(33.3333333333);
    expect(whatPercent(5, 0)).toBe(null);
  });
  it('percent change', () => {
    expect(percentChange(80, 100)).toBe(25);
    expect(percentChange(100, 80)).toBe(-20);
    expect(percentChange(-50, -25)).toBe(50);
    expect(percentChange(0, 10)).toBe(null);
  });
  it('reverse percentages', () => {
    expect(wholeFromPart(12, 15)).toBe(80);
    expect(beforeChange(118, 18)).toBe(100);
    expect(beforeChange(80, -20)).toBe(100);
    expect(beforeChange(0, -100)).toBe(null);
    expect(applyChange(100, 18)).toBe(118);
    expect(applyChange(100, -20)).toBe(80);
  });
  it('parse and format', () => {
    expect(parseNum('12.5%')).toBe(12.5);
    expect(parseNum('1,250')).toBe(1250);
    expect(parseNum('abc')).toBe(null);
    expect(fmt(1234.5678912)).toBe('1,234.567891');
  });
});
