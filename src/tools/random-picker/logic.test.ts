import { describe, it, expect } from 'vitest';
import { randomInt, parseItems, pick, shuffle, remainingIndexes } from './logic';

/** A scripted source that returns the given values in order. */
const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };

describe('randomInt', () => {
  it('maps values below the limit with modulo', () => {
    expect(randomInt(6, seq(0))).toBe(0);
    expect(randomInt(6, seq(13))).toBe(1);
    expect(randomInt(10, seq(4294967289))).toBe(9);
  });
  it('rejects the biased top block and draws again', () => {
    // floor(2^32 / 6) * 6 = 4294967292, so 4294967292..4294967295 are rejected.
    expect(randomInt(6, seq(4294967292, 4294967295, 7))).toBe(1);
    // For n = 3 the limit is 4294967295, so only 4294967295 is rejected.
    expect(randomInt(3, seq(4294967295, 4294967294))).toBe(2);
  });
  it('n = 1 always gives 0 and bad n throws', () => {
    expect(randomInt(1, seq(99))).toBe(0);
    expect(() => randomInt(0)).toThrow();
    expect(() => randomInt(2.5)).toThrow();
  });
  it('the crypto source covers every value and stays in range', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) { const v = randomInt(7); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(7); seen.add(v); }
    expect(seen.size).toBe(7);
  });
});

describe('parseItems', () => {
  it('trims and drops blank lines', () => {
    expect(parseItems('  Ana \n\n Ben\r\nChloe\n   \n')).toEqual(['Ana', 'Ben', 'Chloe']);
  });
});

describe('pick', () => {
  const items = ['a', 'b', 'c', 'd', 'e'];
  it('without repeats gives a partial shuffle', () => {
    // i=0: j = 3, list becomes d b c a e; i=1: j = 1, unchanged; i=2: j = 2 + 2 = 4, list becomes d b e a c.
    expect(pick(items, 3, true, seq(3, 0, 2))).toEqual(['d', 'b', 'e']);
  });
  it('picks N distinct items', () => {
    for (let k = 0; k < 50; k++) {
      const p = pick(items, 5, true);
      expect(new Set(p).size).toBe(5);
    }
  });
  it('with repeats can return the same item', () => {
    expect(pick(items, 3, false, seq(1, 1, 6))).toEqual(['b', 'b', 'b']);
  });
  it('explains impossible requests', () => {
    expect(() => pick([], 1, true)).toThrow('Add at least one item');
    expect(() => pick(items, 6, true)).toThrow('There are only 5 items left to pick from. Pick fewer or start over.');
    expect(() => pick(['x'], 2, true)).toThrow('There is only 1 item left');
    expect(() => pick(items, 0, true)).toThrow('Pick at least 1 item.');
  });
});

describe('shuffle and remaining', () => {
  it('shuffle keeps every item once', () => {
    const s = shuffle(['a', 'b', 'c', 'd'], seq(0, 0, 0));
    // i=3,j=0 -> d b c a; i=2,j=0 -> c b d a; i=1,j=0 -> b c d a
    expect(s).toEqual(['b', 'c', 'd', 'a']);
  });
  it('remainingIndexes', () => {
    expect(remainingIndexes(5, new Set([1, 3]))).toEqual([0, 2, 4]);
  });
});
