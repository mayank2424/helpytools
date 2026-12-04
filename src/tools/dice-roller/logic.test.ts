import { describe, it, expect } from 'vitest';
import { parseNotation, formatNotation, bounds, roll, describeRoll, flipCoin } from './logic';

const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };

describe('parseNotation', () => {
  it('reads groups and constants', () => {
    expect(parseNotation('2d6+1')).toEqual([
      { kind: 'dice', sign: 1, count: 2, sides: 6, label: '2d6' },
      { kind: 'const', sign: 1, value: 1 },
    ]);
    expect(formatNotation(parseNotation(' 2D6 + 1d4 - 1 '))).toBe('2d6+1d4-1');
    expect(formatNotation(parseNotation('d20'))).toBe('1d20');
    expect(parseNotation('d%')[0]).toMatchObject({ sides: 100, label: '1d%' });
    expect(parseNotation('4dF')[0]).toMatchObject({ sides: 'F', count: 4, label: '4dF' });
    expect(formatNotation(parseNotation('-1+3d8'))).toBe('-1+3d8');
  });
  it('rejects bad notation with a sentence', () => {
    expect(() => parseNotation('')).toThrow('Use dice notation like 2d6+1');
    expect(() => parseNotation('2x6')).toThrow('Could not read "2x6"');
    expect(() => parseNotation('2d6++1')).toThrow('Could not read');
    expect(() => parseNotation('2d6 3')).toThrow('Could not read');
    expect(() => parseNotation('5')).toThrow('Add at least one die');
    expect(() => parseNotation('0d6')).toThrow('Roll at least 1 die');
    expect(() => parseNotation('101d6')).toThrow('Roll at most 100 dice in one group.');
    expect(() => parseNotation('d1')).toThrow('A die needs at least 2 sides.');
    expect(() => parseNotation('d1001')).toThrow('Dice can have at most 1000 sides.');
    expect(() => parseNotation('100d6+100d6+100d6+100d6+100d6+1d6')).toThrow('Roll at most 500 dice at once.');
  });
});

describe('bounds', () => {
  it('computes min, max and mean', () => {
    expect(bounds(parseNotation('2d6+1'))).toEqual({ min: 3, max: 13, mean: 8 });
    expect(bounds(parseNotation('d20'))).toEqual({ min: 1, max: 20, mean: 10.5 });
    expect(bounds(parseNotation('3d8-2'))).toEqual({ min: 1, max: 22, mean: 11.5 });
    expect(bounds(parseNotation('4dF'))).toEqual({ min: -4, max: 4, mean: 0 });
    expect(bounds(parseNotation('1d6-1d4'))).toEqual({ min: -3, max: 5, mean: 1 });
  });
});

describe('roll', () => {
  it('rolls with an injected source', () => {
    // randomInt(6, 2) = 2 -> face 3; randomInt(6, 4) = 4 -> face 5.
    const r = roll(parseNotation('2d6+1'), seq(2, 4));
    expect(r.groups).toEqual([{ label: '2d6', sign: 1, rolls: [3, 5], subtotal: 8 }]);
    expect(r.total).toBe(9);
    expect(describeRoll(r)).toBe('2d6 [3, 5] + 1 = 9');
  });
  it('subtracts groups and handles fudge dice', () => {
    const r = roll(parseNotation('1d6-1d4'), seq(5, 3));
    expect(r.total).toBe(6 - 4);
    expect(describeRoll(r)).toBe('1d6 [6] - 1d4 [4] = 2');
    const f = roll(parseNotation('3dF'), seq(0, 1, 2));
    expect(f.total).toBe(0);
    expect(describeRoll(f)).toBe('3dF [-, 0, +] = 0');
  });
  it('stays within bounds with real randomness', () => {
    const t = parseNotation('2d6+1');
    for (let i = 0; i < 500; i++) { const v = roll(t).total; expect(v).toBeGreaterThanOrEqual(3); expect(v).toBeLessThanOrEqual(13); }
  });
  it('flips a coin', () => {
    expect(flipCoin(seq(0))).toBe('Heads');
    expect(flipCoin(seq(1))).toBe('Tails');
  });
});
