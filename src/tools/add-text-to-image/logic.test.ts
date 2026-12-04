import { describe, it, expect } from 'vitest';
import { spotCentre, textSize, stampItem, blockHeight, DEFAULT_STAMP } from './logic';

describe('add text placement', () => {
  it('sizes text from the shorter side', () => {
    expect(textSize({ sizePct: 5 }, 1000, 600)).toBe(30);
    expect(textSize({ sizePct: 1 }, 100, 100)).toBe(6);
  });
  it('keeps preset spots inside the margin', () => {
    expect(spotCentre('br', 1000, 600, 200, 40, 5)).toEqual({ x: 870, y: 550 });
    expect(spotCentre('tl', 1000, 600, 200, 40, 5)).toEqual({ x: 130, y: 50 });
    expect(spotCentre('c', 1000, 600, 200, 40, 5)).toEqual({ x: 500, y: 300 });
    expect(spotCentre('t', 1000, 600, 200, 40, 0)).toEqual({ x: 500, y: 20 });
    expect(spotCentre('r', 1000, 600, 200, 40, 0)).toEqual({ x: 900, y: 300 });
  });
  it('uses dragged fractions as they are', () => {
    expect(spotCentre({ fx: 0.25, fy: 0.5 }, 800, 400, 10, 10, 5)).toEqual({ x: 200, y: 200 });
  });
  it('builds a text item, tiled when asked', () => {
    const it = stampItem({ ...DEFAULT_STAMP, sizePct: 10, spot: 'c' }, 400, 200, [100]);
    expect(it).toMatchObject({ x: 200, y: 100, size: 20, text: '© Your name', tile: undefined });
    expect(stampItem({ ...DEFAULT_STAMP, tiled: true }, 400, 200, [100]).tile).toEqual({ angle: -30, gap: 3 });
    expect(blockHeight(2, 10)).toBe(24);
  });
});
