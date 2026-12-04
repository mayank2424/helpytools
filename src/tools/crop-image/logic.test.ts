import { describe, it, expect } from 'vitest';
import { initialBox, moveBox, dragHandle, withRatio, toFractions, round } from './logic';

describe('crop box', () => {
  it('starts centred with the ratio', () => {
    expect(round(initialBox(1000, 500, 1))).toEqual({ x: 250, y: 0, w: 500, h: 500 });
    expect(round(initialBox(1000, 500, null, 0.8))).toEqual({ x: 100, y: 50, w: 800, h: 400 });
  });
  it('moves inside the image', () => {
    expect(moveBox({ x: 10, y: 10, w: 100, h: 100 }, -50, 5, 500, 500)).toEqual({ x: 0, y: 15, w: 100, h: 100 });
    expect(moveBox({ x: 390, y: 10, w: 100, h: 100 }, 50, 0, 500, 500).x).toBe(400);
  });
  it('drags a free handle', () => {
    const b = { x: 100, y: 100, w: 200, h: 200 };
    expect(dragHandle(b, 'se', { x: 400, y: 350 }, null, 1000, 1000)).toEqual({ x: 100, y: 100, w: 300, h: 250 });
    expect(dragHandle(b, 'nw', { x: 50, y: 80 }, null, 1000, 1000)).toEqual({ x: 50, y: 80, w: 250, h: 220 });
    expect(dragHandle(b, 'e', { x: 2000, y: 0 }, null, 1000, 1000)).toEqual({ x: 100, y: 100, w: 900, h: 200 });
  });
  it('keeps the ratio and stays inside', () => {
    const b = { x: 100, y: 100, w: 200, h: 200 };
    expect(dragHandle(b, 'se', { x: 500, y: 300 }, 1, 1000, 1000)).toEqual({ x: 100, y: 100, w: 400, h: 400 });
    expect(dragHandle(b, 'se', { x: 5000, y: 5000 }, 1, 1000, 600)).toEqual({ x: 100, y: 100, w: 500, h: 500 });
    expect(dragHandle(b, 'e', { x: 600, y: 0 }, 2, 1000, 1000)).toEqual({ x: 100, y: 75, w: 500, h: 250 });
    expect(dragHandle(b, 'n', { x: 0, y: 0 }, 1, 1000, 1000)).toEqual({ x: 50, y: 0, w: 300, h: 300 });
  });
  it('switches ratio around the same centre', () => {
    expect(round(withRatio({ x: 0, y: 0, w: 1000, h: 500 }, 1, 1000, 500))).toEqual({ x: 250, y: 0, w: 500, h: 500 });
    expect(toFractions({ x: 250, y: 0, w: 500, h: 500 }, 1000, 500)).toEqual({ fx: 0.25, fy: 0, fw: 0.5, fh: 1 });
  });
});
