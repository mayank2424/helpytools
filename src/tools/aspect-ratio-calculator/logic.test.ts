import { describe, it, expect } from 'vitest';
import { ratioOf, parseRatio, fit, gcd } from './logic';

describe('aspect ratio calculator', () => {
  it('simplifies sizes and names common ratios', () => {
    expect(ratioOf(1920, 1080)).toMatchObject({ w: 16, h: 9, decimal: 1.778, name: 'Widescreen video' });
    expect(ratioOf(1080, 1350)).toMatchObject({ w: 4, h: 5, name: 'Portrait post' });
    expect(ratioOf(1000, 700)).toMatchObject({ w: 10, h: 7, name: undefined });
    expect(ratioOf(0, 10)).toBeNull();
    expect(gcd(1920, 1080)).toBe(120);
  });
  it('parses ratios however people type them', () => {
    expect(parseRatio('16:9')).toBeCloseTo(1.7778, 3);
    expect(parseRatio('4 x 5')).toBe(0.8);
    expect(parseRatio('2.39')).toBe(2.39);
    expect(parseRatio('wide')).toBeNull();
  });
  it('works out the missing side, with even numbers for video', () => {
    expect(fit(16 / 9, { width: 1280 })).toEqual({ width: 1280, height: 720 });
    expect(fit(16 / 9, { height: 1080 })).toEqual({ width: 1920, height: 1080 });
    expect(fit(2.39, { width: 1920 }, true)).toEqual({ width: 1920, height: 804 });
    expect(fit(2.39, { width: 1920 })).toEqual({ width: 1920, height: 803 });
    expect(fit(1, {})).toBeNull();
  });
});
