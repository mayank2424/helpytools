import { describe, it, expect } from 'vitest';
import { diffJson, parseSide } from './logic';

describe('json diff', () => {
  it('finds added, removed and changed values by path', () => {
    const d = diffJson({ a: 1, b: { c: [1, 2], d: 'x' }, gone: true }, { a: 1, b: { c: [1, 3, 4], d: 'y' }, 'new key': null });
    expect(d).toEqual([
      { path: 'b.c[1]', kind: 'changed', before: 2, after: 3 },
      { path: 'b.c[2]', kind: 'added', after: 4 },
      { path: 'b.d', kind: 'changed', before: 'x', after: 'y' },
      { path: 'gone', kind: 'removed', before: true },
      { path: '["new key"]', kind: 'added', after: null },
    ]);
  });
  it('ignores key order and reports type changes', () => {
    expect(diffJson({ a: 1, b: 2 }, { b: 2, a: 1 })).toEqual([]);
    expect(diffJson({ a: [1] }, { a: { 0: 1 } })).toEqual([{ path: 'a', kind: 'changed', before: [1], after: { 0: 1 } }]);
  });
  it('explains bad JSON', () => {
    const r = parseSide('{oops', 'left');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('left box is not valid JSON');
  });
});
