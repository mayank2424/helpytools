import { describe, it, expect } from 'vitest';
import { defaultPlacement, toBottomLeft, formatDate, inkBounds } from './logic';

describe('sign helpers', () => {
  it('places a new signature', () => {
    expect(defaultPlacement(612, 792, 300, 100)).toEqual({ x: (612 - 195.84) / 2, y: 792 * 0.7, w: 195.84, h: 65.28 });
  });
  it('flips to bottom-left origin', () => {
    expect(toBottomLeft(800, { x: 10, y: 100, w: 50, h: 20 })).toEqual({ x: 10, y: 680, w: 50, h: 20 });
  });
  it('formats dates', () => {
    const d = new Date(2026, 11, 2);
    expect(formatDate(d, 'iso')).toBe('2026-12-02');
    expect(formatDate(d, 'us')).toBe('12/02/2026');
    expect(formatDate(d, 'eu')).toBe('02/12/2026');
    expect(formatDate(d, 'long')).toBe('2 December 2026');
  });
  it('trims ink', () => {
    expect(inkBounds([{ x: 10, y: 20 }, { x: 50, y: 40 }], 5, 100, 100)).toEqual({ x: 5, y: 15, w: 50, h: 30 });
    expect(inkBounds([], 5, 100, 100)).toBeNull();
  });
});
