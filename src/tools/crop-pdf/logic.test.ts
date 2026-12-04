import { describe, it, expect } from 'vitest';
import { cropRect, marginsFromBox } from './logic';

describe('crop', () => {
  it('turns margins into a rectangle', () => {
    expect(cropRect(600, 800, { top: 10, right: 20, bottom: 30, left: 40 })).toEqual({ x: 40, y: 30, width: 540, height: 760 });
    expect(cropRect(100, 100, { top: 50, right: 0, bottom: 45, left: 0 })).toBeNull();
    expect(cropRect(100, 100, { top: -1, right: 0, bottom: 0, left: 0 })).toBeNull();
  });
  it('reads margins back from a frame', () => {
    expect(marginsFromBox(600, 800, { x: 40, y: 10, w: 540, h: 760 })).toEqual({ top: 10, left: 40, right: 20, bottom: 30 });
  });
});
