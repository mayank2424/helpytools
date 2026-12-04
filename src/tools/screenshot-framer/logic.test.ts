import { describe, it, expect } from 'vitest';
import { layout, barHeight, shadowFor, GRADIENTS, SIZES } from './logic';

describe('screenshot framer layout', () => {
  it('bar heights scale and clamp', () => {
    expect(barHeight('none', 1000)).toBe(0);
    expect(barHeight('mac', 1000)).toBe(40);
    expect(barHeight('mac', 100)).toBe(22);
    expect(barHeight('browser', 1000)).toBe(55);
    expect(barHeight('browser', 4000)).toBe(84);
  });
  it('fit mode grows the canvas by the padding and the bar', () => {
    const l = layout(600, 400, 'mac', 10, null);
    expect(l.bar).toBe(24);
    expect([l.width, l.height]).toEqual([600 + 84, 424 + 84]);
    expect(l.shot).toEqual({ x: 42, y: 66, w: 600, h: 400 });
    expect(l.scale).toBe(1);
  });
  it('preset sizes keep the output size and centre the window', () => {
    const l = layout(600, 400, 'none', 10, [1080, 1080]);
    expect([l.width, l.height]).toEqual([1080, 1080]);
    expect(l.shot.w).toBeCloseTo(864, 6);
    expect(l.shot.h).toBeCloseTo(576, 6);
    expect(l.shot.x).toBeCloseTo(108, 6);
    expect(l.shot.y).toBeCloseTo(252, 6);
  });
  it('tall screenshots are limited by height in a wide frame', () => {
    const l = layout(400, 800, 'none', 0, [1200, 675]);
    expect(l.shot.h).toBeCloseTo(675, 6);
    expect(l.shot.w).toBeCloseTo(337.5, 6);
  });
  it('shadows and presets', () => {
    expect(shadowFor('none', { x: 0, y: 0, w: 100, h: 100 })).toBeNull();
    expect(shadowFor('soft', { x: 0, y: 0, w: 1000, h: 500 })).toEqual({ blur: 30, y: 13, alpha: 0.22 });
    expect(GRADIENTS.every((g) => g.stops.every((s) => /^#[0-9A-F]{6}$/.test(s)))).toBe(true);
    expect(SIZES.find((s) => s.id === 'x')!.size).toEqual([1200, 675]);
  });
});
