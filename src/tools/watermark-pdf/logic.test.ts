import { describe, it, expect } from 'vitest';
import { centredOrigin, tileCentres } from './logic';

describe('watermark placement', () => {
  it('centres an unrotated item', () => {
    expect(centredOrigin(300, 400, 100, 20, 0)).toEqual([250, 390]);
  });
  it('centres a rotated item', () => {
    const [x, y] = centredOrigin(0, 0, 100, 0, 90);
    expect(x).toBeCloseTo(0, 6);
    expect(y).toBeCloseTo(-50, 6);
  });
  it('tiles the page with offset rows', () => {
    const t = tileCentres(200, 100, 100, 50);
    expect(t.slice(0, 4)).toEqual([[-50, 25], [50, 25], [150, 25], [250, 25]]);
    expect(t.find(([, y]) => y === 75)).toEqual([0, 75]);
  });
});
