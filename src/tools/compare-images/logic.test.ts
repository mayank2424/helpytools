import { describe, it, expect } from 'vitest';
import { placeB, alignText, diffPixels, percentText, workSize } from './logic';

describe('alignment', () => {
  it('keeps equal sizes', () => {
    expect(placeB({ w: 640, h: 480 }, { w: 640, h: 480 })).toEqual({ x: 0, y: 0, w: 640, h: 480, how: 'same' });
  });
  it('scales the same shape', () => {
    expect(placeB({ w: 640, h: 480 }, { w: 160, h: 120 })).toEqual({ x: 0, y: 0, w: 640, h: 480, how: 'scaled' });
  });
  it('fits a different shape, centred', () => {
    expect(placeB({ w: 640, h: 480 }, { w: 900, h: 260 })).toEqual({ x: 0, y: 148, w: 640, h: 185, how: 'fitted' });
    expect(alignText({ w: 640, h: 480 }, { w: 900, h: 260 }, { w: 640, h: 480 }, placeB({ w: 640, h: 480 }, { w: 900, h: 260 }))).toMatch(/different shape/);
  });
  it('caps the working size', () => {
    expect(workSize({ w: 8000, h: 6000 })).toEqual({ w: 4000, h: 3000 });
    expect(workSize({ w: 640, h: 480 })).toEqual({ w: 640, h: 480 });
    const f = workSize({ w: 8000, h: 6000 });
    expect(placeB({ w: 8000, h: 6000 }, { w: 8000, h: 6000 }, f)).toEqual({ x: 0, y: 0, w: 4000, h: 3000, how: 'same' });
  });
});

describe('difference', () => {
  const px = (...v: number[]) => new Uint8ClampedArray(v);
  it('counts changed pixels', () => {
    const a = px(0, 0, 0, 255, 10, 10, 10, 255, 200, 200, 200, 255, 0, 0, 0, 0);
    const b = px(0, 0, 0, 255, 15, 10, 10, 255, 100, 200, 200, 255, 0, 0, 0, 255);
    const r = diffPixels(a, b, 2, 2, 0);
    expect(r.changed).toBe(3);
    expect(r.maxDelta).toBe(255);
    expect(Array.from(r.image.slice(8, 12))).toEqual([230, 40, 60, 255]);
    expect(diffPixels(a, b, 2, 2, 5).changed).toBe(2);
    expect(diffPixels(a, a, 2, 2).changed).toBe(0);
  });
  it('rejects mismatched buffers', () => {
    expect(() => diffPixels(px(0, 0, 0, 0), px(0, 0, 0, 0), 2, 1)).toThrow();
  });
  it('formats percentages', () => {
    expect(percentText(0, 100)).toBe('0%');
    expect(percentText(1, 1_000_000)).toBe('under 0.01%');
    expect(percentText(1234, 10000)).toBe('12.34%');
    expect(percentText(1, 4)).toBe('25%');
  });
});
