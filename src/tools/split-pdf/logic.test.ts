import { describe, it, expect } from 'vitest';
import { splitGroups, parseSize } from './logic';
import { parseRanges, parseRangeGroups, formatRanges, everyN, partName } from '../merge-pdf/shared/ranges';

describe('split groups', () => {
  it('every page', () => expect(splitGroups('each', 3, {}).groups).toEqual([[1], [2], [3]]));
  it('every N pages', () => expect(splitGroups('every', 7, { n: 3 }).groups).toEqual([[1, 2, 3], [4, 5, 6], [7]]));
  it('rejects N below 1', () => expect(splitGroups('every', 7, { n: 0 }).error).toMatch(/1 or more/));
  it('ranges become one file each', () => expect(splitGroups('ranges', 9, { ranges: '1-3,5,8-' }).groups).toEqual([[1, 2, 3], [5], [8, 9]]));
});

describe('range parsing', () => {
  it('handles open ends, reverse and last', () => {
    expect(parseRanges('-3', 9).pages).toEqual([1, 2, 3]);
    expect(parseRanges('5-3', 9).pages).toEqual([5, 4, 3]);
    expect(parseRanges('last', 9).pages).toEqual([9]);
    expect(parseRanges(' 2 , 2 , 1 ', 9, { unique: true }).pages).toEqual([1, 2]);
  });
  it('explains bad input', () => {
    expect(parseRanges('12', 9).error).toBe('Page 12 does not exist. This PDF has 9 pages.');
    expect(parseRanges('0', 9).error).toBe('Page numbers start at 1.');
    expect(parseRanges('a-b', 9).error).toBe('"a-b" is not a page number or range.');
    expect(parseRangeGroups('', 9).error).toMatch(/Enter pages/);
  });
  it('formats compact ranges', () => {
    expect(formatRanges([9, 1, 2, 3, 5, 8])).toBe('1-3,5,8-9');
    expect(formatRanges([])).toBe('');
  });
  it('chunks and names parts', () => {
    expect(everyN(4, 2)).toEqual([[1, 2], [3, 4]]);
    expect(partName('doc', [3, 4, 5])).toBe('doc-p3-5.pdf');
    expect(partName('doc', [7])).toBe('doc-p7.pdf');
    expect(partName('doc', [1, 4])).toBe('doc-p1-etc.pdf');
  });
});

describe('parseSize', () => {
  it('reads sizes', () => {
    expect(parseSize('2')).toBe(2_000_000);
    expect(parseSize('500 KB')).toBe(500_000);
    expect(parseSize('1.5mb')).toBe(1_500_000);
    expect(parseSize('0')).toBeNull();
    expect(parseSize('lots')).toBeNull();
  });
});
