import { describe, it, expect } from 'vitest';
import { keptPages } from './logic';

describe('keptPages', () => {
  it('keeps the pages not removed, in order', () => {
    expect(keptPages(6, [2, 5, 6])).toEqual([1, 3, 4]);
    expect(keptPages(3, [])).toEqual([1, 2, 3]);
    expect(keptPages(2, [1, 2])).toEqual([]);
  });
});
