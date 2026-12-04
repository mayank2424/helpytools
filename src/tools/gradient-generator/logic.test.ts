import { describe, it, expect } from 'vitest';
import { gradientCss, gradientValue, move, addStop } from './logic';

describe('gradient generator', () => {
  it('builds linear and radial CSS', () => {
    expect(gradientCss({ type: 'linear', angle: 135, shape: 'circle', at: 'center', stops: [{ color: '#FF7A18', pos: 0 }, { color: 'rgb(175 0 45 / 50%)', pos: 62.25 }, { color: 'teal', pos: 100 }] }))
      .toBe('background: linear-gradient(135deg, #ff7a18 0%, #af002d80 62.3%, #008080 100%);');
    expect(gradientValue({ type: 'linear', angle: -90, shape: 'circle', at: 'center', stops: [{ color: '#000', pos: 0 }, { color: '#fff', pos: 100 }] })).toBe('linear-gradient(270deg, #000000 0%, #ffffff 100%)');
    expect(gradientValue({ type: 'radial', angle: 0, shape: 'ellipse', at: 'top left', stops: [{ color: 'white', pos: 0 }, { color: 'black', pos: 100 }] })).toBe('radial-gradient(ellipse at top left, #ffffff 0%, #000000 100%)');
  });
  it('explains bad stops', () => {
    const base = { type: 'linear' as const, angle: 90, shape: 'circle' as const, at: 'center' };
    expect(() => gradientValue({ ...base, stops: [{ color: '#000', pos: 0 }] })).toThrow('A gradient needs at least two colour stops.');
    expect(() => gradientValue({ ...base, stops: [{ color: '#000', pos: 0 }, { color: 'nope', pos: 100 }] })).toThrow('Stop 2: "nope" is not a colour.');
    expect(() => gradientValue({ ...base, stops: [{ color: '#000', pos: 0 }, { color: '#fff', pos: 140 }] })).toThrow('Stop 2: the position must be a number from 0 to 100.');
  });
  it('reorders and adds stops', () => {
    expect(move([1, 2, 3], 2, -1)).toEqual([1, 3, 2]);
    expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(addStop([{ color: '#000', pos: 0 }, { color: '#fff', pos: 100 }])).toEqual([{ color: '#000', pos: 0 }, { color: '#fff', pos: 100 }, { color: '#000', pos: 50 }]);
  });
});
