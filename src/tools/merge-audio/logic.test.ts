import { describe, it, expect } from 'vitest';
import { moveItem, mergedLength } from './logic';

describe('merge helpers', () => {
  it('moves items', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
  });
  it('computes the merged length', () => {
    expect(mergedLength([2, 1], 0, 0)).toBe(3);
    expect(mergedLength([2, 1, 1], 0.5, 0)).toBe(5);
    expect(mergedLength([2, 1], 0, 0.25)).toBe(2.75);
    expect(mergedLength([2, 1], 0, 5)).toBe(2.5);
  });
});
