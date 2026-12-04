import { describe, it, expect } from 'vitest';
import { dragRect, moveRect, resizeRect, hitRect, bigEnough, coverage } from './logic';

describe('blur regions', () => {
  it('normalises and clips a drag', () => {
    expect(dragRect({ x: 120, y: 90 }, { x: -10, y: 30 }, 100, 80)).toEqual({ x: 0, y: 30, w: 100, h: 50 });
  });
  it('moves inside the image', () => {
    expect(moveRect({ x: 10, y: 10, w: 30, h: 20 }, 100, -50, 100, 80)).toEqual({ x: 70, y: 0, w: 30, h: 20 });
  });
  it('resizes with a minimum and a limit', () => {
    expect(resizeRect({ x: 10, y: 10, w: 30, h: 20 }, -100, 500, 100, 80)).toEqual({ x: 10, y: 10, w: 4, h: 70 });
  });
  it('hits the topmost rectangle', () => {
    const rs = [{ x: 0, y: 0, w: 50, h: 50 }, { x: 20, y: 20, w: 50, h: 50 }];
    expect(hitRect(rs, { x: 30, y: 30 })).toBe(1);
    expect(hitRect(rs, { x: 5, y: 5 })).toBe(0);
    expect(hitRect(rs, { x: 90, y: 90 })).toBe(-1);
  });
  it('ignores taps and reports coverage', () => {
    expect(bigEnough({ x: 0, y: 0, w: 3, h: 30 }, 400, 300)).toBe(false);
    expect(bigEnough({ x: 0, y: 0, w: 10, h: 10 }, 400, 300)).toBe(true);
    expect(coverage([{ x: 0, y: 0, w: 50, h: 40 }], 100, 80)).toBe(25);
  });
});
