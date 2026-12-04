import { describe, it, expect } from 'vitest';
import { splitRows, splitByColumn, safeName } from './logic';

const T = [['id', 'team'], ['1', 'red'], ['2', 'blue'], ['3', 'red'], ['4', ''], ['5', 'blue']];

describe('csv split', () => {
  it('splits by row count and keeps the header in every part', () => {
    const parts = splitRows(T, 2);
    expect(parts.map((p) => p.length)).toEqual([3, 3, 2]);
    expect(parts.every((p) => p[0][0] === 'id')).toBe(true);
    expect(splitRows(T, 0)).toEqual([]);
  });
  it('splits by the values of a column', () => {
    const g = splitByColumn(T, 1);
    expect(g.map((x) => [x.value, x.rows.length - 1])).toEqual([['red', 2], ['blue', 2], ['', 1]]);
  });
  it('makes safe file names', () => {
    expect(safeName(' North / West ')).toBe('North-West');
    expect(safeName('')).toBe('blank');
  });
});
