import { describe, it, expect } from 'vitest';
import { pickAt, pushHistory, nudge, hex } from './logic';

describe('colour picker', () => {
  // 2x2: red, green / blue, white
  const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]);
  it('picks a pixel and averages', () => {
    expect(hex(pickAt(data, 2, 2, 1, 0).rgb)).toBe('#00ff00');
    expect(pickAt(data, 2, 2, 0, 0, 3).rgb).toEqual([142, 85, 85]);
    expect(hex(pickAt(data, 2, 2, 9, 9).rgb)).toBe('#ffffff');
  });
  it('keeps a short history without duplicates', () => {
    expect(pushHistory(['#111111', '#222222'], '#222222')).toEqual(['#222222', '#111111']);
    expect(pushHistory(['a', 'b', 'c'], 'd', 3)).toEqual(['d', 'a', 'b']);
  });
  it('nudges with arrows and clamps', () => {
    expect(nudge('ArrowRight', false, { x: 0, y: 0 }, 10, 10)).toEqual({ x: 1, y: 0 });
    expect(nudge('ArrowUp', true, { x: 5, y: 5 }, 10, 10)).toEqual({ x: 5, y: 0 });
    expect(nudge('Enter', false, { x: 5, y: 5 }, 10, 10)).toBeNull();
  });
});
