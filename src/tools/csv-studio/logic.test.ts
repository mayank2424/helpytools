import { describe, it, expect } from 'vitest';
import { filterRows, dedupe, profile, toRecords, toMarkdown, trimCells, dropEmptyRows, pickColumns, num } from './logic';

const T = [['name', 'city', 'score'], ['Asha', 'Pune', '82'], ['Leo', 'Delhi', '1,204'], ['Mina', 'pune', ''], ['Asha', 'Pune', '82']];

describe('csv studio', () => {
  it('reads numbers the way people write them', () => {
    expect(num('1,204')).toBe(1204);
    expect(num(' 12.5% ')).toBe(12.5);
    expect(num('12a')).toBeNull();
    expect(num('')).toBeNull();
  });
  it('filters by search and by rules, ignoring case', () => {
    expect(filterRows(T, 'pune', []).length).toBe(4);
    expect(filterRows(T, '', [{ col: 2, op: 'gt', value: '100' }]).map((r) => r[0])).toEqual(['name', 'Leo']);
    expect(filterRows(T, '', [{ col: 2, op: 'empty', value: '' }]).map((r) => r[0])).toEqual(['name', 'Mina']);
    expect(filterRows(T, '', [{ col: 1, op: 'equals', value: 'PUNE' }, { col: 0, op: 'not', value: 'mina' }]).length).toBe(3);
    expect(filterRows(T, '', [{ col: 0, op: 'contains', value: '' }]).length).toBe(5);
  });
  it('removes repeated rows, whole or by chosen columns', () => {
    expect(dedupe(T)).toMatchObject({ removed: 1 });
    expect(dedupe(T, [1]).rows.map((r) => r[0])).toEqual(['name', 'Asha', 'Leo']);
  });
  it('profiles each column', () => {
    const p = profile(T);
    expect(p[2]).toMatchObject({ numeric: true, filled: 3, empty: 1, min: 82, max: 1204, sum: 1368 });
    expect(p[1]).toMatchObject({ numeric: false, unique: 3 });
    expect(p[0].top[0]).toEqual(['Asha', 2]);
  });
  it('cleans, picks columns and exports', () => {
    expect(trimCells([['a '], ['  b   c ']])).toEqual([['a'], ['b c']]);
    expect(dropEmptyRows([['a'], [''], ['x']])).toEqual([['a'], ['x']]);
    expect(pickColumns(T, [2, 0])[1]).toEqual(['82', 'Asha']);
    expect(toRecords(T)[1]).toEqual({ name: 'Leo', city: 'Delhi', score: 1204 });
    expect(toMarkdown([['a', 'b'], ['1|2', 'x']])).toBe('| a | b |\n| --- | --- |\n| 1\\|2 | x |');
  });
});
