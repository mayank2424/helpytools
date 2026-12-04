import { describe, it, expect } from 'vitest';
import { totalDegrees, turnOps, describeTurn } from './logic';

describe('rotate logic', () => {
  it('adds quarter turns and fine angles', () => {
    expect(totalDegrees({ quarter: 1, flipH: false, flipV: false, angle: 0 })).toBe(90);
    expect(totalDegrees({ quarter: -1, flipH: false, flipV: false, angle: 0 })).toBe(-90);
    expect(totalDegrees({ quarter: 2, flipH: false, flipV: false, angle: 15 })).toBe(-165);
    expect(totalDegrees({ quarter: 4, flipH: false, flipV: false, angle: 0 })).toBe(0);
  });
  it('builds worker ops, flip first', () => {
    expect(turnOps({ quarter: 1, flipH: true, flipV: false, angle: 0 }, '#fff')).toEqual([{ t: 'flip', h: true, v: false }, { t: 'rotate', deg: 90, fill: '#fff' }]);
    expect(turnOps({ quarter: 0, flipH: false, flipV: false, angle: 0 }, null)).toEqual([]);
  });
  it('describes the change', () => {
    expect(describeTurn({ quarter: 3, flipH: false, flipV: true, angle: 0 })).toBe('Rotated 90° counterclockwise, flipped top to bottom');
    expect(describeTurn({ quarter: 0, flipH: false, flipV: false, angle: 0 })).toBe('Upright as stored (orientation applied)');
    expect(describeTurn({ quarter: 2, flipH: false, flipV: false, angle: 0 })).toBe('Rotated 180°');
  });
});
