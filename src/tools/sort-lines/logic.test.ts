import { describe, it, expect } from 'vitest';
import { sortLines } from './logic';
import { seeded } from '../lorem-ipsum/logic';

const T = 'file 10\nFile 2\nbanana\napple\nfile 1\n';
describe('sort lines', () => {
  it('alphabetical, case-insensitive', () => {
    expect(sortLines(T, { mode: 'alpha', caseInsensitive: true })).toEqual(['apple', 'banana', 'file 1', 'file 10', 'File 2']);
  });
  it('natural order puts 2 before 10', () => {
    expect(sortLines(T, { mode: 'natural', caseInsensitive: true })).toEqual(['apple', 'banana', 'file 1', 'File 2', 'file 10']);
    expect(sortLines(T, { mode: 'natural', caseInsensitive: true, descending: true })).toEqual(['file 10', 'File 2', 'file 1', 'banana', 'apple']);
  });
  it('by length, reverse, trim and empty lines', () => {
    expect(sortLines('ccc\na\nbb', { mode: 'length' })).toEqual(['a', 'bb', 'ccc']);
    expect(sortLines('1\n2\n3', { mode: 'reverse' })).toEqual(['3', '2', '1']);
    expect(sortLines('  b\n\na ', { mode: 'alpha', trim: true, removeEmpty: true })).toEqual(['a', 'b']);
  });
  it('shuffle keeps every line', () => {
    const out = sortLines('a\nb\nc\nd\ne', { mode: 'shuffle', random: seeded(7) });
    expect([...out].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(out).toEqual(sortLines('a\nb\nc\nd\ne', { mode: 'shuffle', random: seeded(7) }));
  });
});
