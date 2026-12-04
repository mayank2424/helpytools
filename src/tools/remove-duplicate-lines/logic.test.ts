import { describe, it, expect } from 'vitest';
import { dedupeLines } from './logic';

describe('remove duplicate lines', () => {
  const T = 'apples\nBananas\napples\n  bananas\n\ncherries\napples\n';
  it('keeps the first copy', () => {
    const r = dedupeLines(T, { ignoreEdges: true });
    expect(r.lines).toEqual(['apples', 'Bananas', '  bananas', '', 'cherries']);
    expect(r.removed).toBe(2);
  });
  it('ignores case and removes empty lines', () => {
    const r = dedupeLines(T, { ignoreEdges: true, caseInsensitive: true, removeEmpty: true });
    expect(r.lines).toEqual(['apples', 'Bananas', 'cherries']);
    expect(r.removed).toBe(3);
    expect(r.emptyRemoved).toBe(1);
    expect(r.duplicates).toEqual([{ line: 'apples', count: 3 }, { line: 'Bananas', count: 2 }]);
  });
  it('keeps the last copy', () => {
    expect(dedupeLines('a\nb\na', { keep: 'last' }).lines).toEqual(['b', 'a']);
  });
  it('collapses inner spaces when asked', () => {
    expect(dedupeLines('a  b\na b', { collapseSpaces: true }).lines).toEqual(['a  b']);
  });
});
