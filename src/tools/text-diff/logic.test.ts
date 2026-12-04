import { describe, it, expect } from 'vitest';
import { diffLines, diffWordsWithSpace } from 'diff';
import { buildRows, collapseRows, sides, countChanges, type Change } from './logic';

describe('text diff rows', () => {
  it('pairs removed and added lines as modified rows', () => {
    const ch = diffLines('a\nb\nc\n', 'a\nB\nc\nd\n') as Change[];
    const rows = buildRows(ch);
    expect(rows.map((r) => r.kind)).toEqual(['same', 'mod', 'same', 'add']);
    expect(rows[1]).toMatchObject({ l: 2, r: 2, left: 'b', right: 'B' });
    expect(rows[3]).toMatchObject({ r: 4, right: 'd' });
    expect(countChanges(ch, 'lines')).toEqual({ added: 2, removed: 1, same: 2 });
  });
  it('collapses long unchanged runs', () => {
    const a = Array.from({ length: 20 }, (_, i) => `l${i}`).join('\n');
    const b = a.replace('l10', 'X');
    const rows = collapseRows(buildRows(diffLines(a, b) as Change[]), 2);
    expect(rows.map((r) => r.kind)).toEqual(['skip', 'same', 'same', 'mod', 'same', 'same', 'skip']);
    expect(rows[0].skipped).toBe(8);
    expect(rows[6].skipped).toBe(7);
  });
  it('splits word changes into two sides', () => {
    const [l, r] = sides(diffWordsWithSpace('the red fox', 'the blue fox') as Change[]);
    expect(l.filter((s) => s.k === -1).map((s) => s.t)).toEqual(['red']);
    expect(r.filter((s) => s.k === 1).map((s) => s.t)).toEqual(['blue']);
  });
});
