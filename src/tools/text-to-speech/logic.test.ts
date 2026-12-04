import { describe, it, expect } from 'vitest';
import { chunkText, wordAt } from './logic';

describe('speech chunks', () => {
  it('groups sentences up to the limit and keeps offsets', () => {
    const t = 'One two. Three four! Five six?';
    const c = chunkText(t, 25);
    expect(c.map((x) => x.text.trim())).toEqual(['One two. Three four!', 'Five six?']);
    for (const x of c) expect(t.slice(x.start, x.start + x.text.length)).toBe(x.text);
  });
  it('splits a very long sentence at spaces', () => {
    const t = 'word '.repeat(100).trim();
    const c = chunkText(t, 50);
    expect(c.every((x) => x.text.length <= 50)).toBe(true);
    expect(c.map((x) => x.text).join('')).toBe(t);
  });
  it('finds the word at an offset', () => {
    expect(wordAt("hello world's end", 6)).toEqual([6, 13]);
    expect(wordAt('abc', 0, 2)).toEqual([0, 2]);
  });
});
