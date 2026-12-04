import { describe, it, expect } from 'vitest';
import { splitThread, count } from './logic';

describe('thread splitter', () => {
  it('keeps short text as one post without a counter', () => {
    expect(splitThread('Hello there.', 280)).toEqual(['Hello there.']);
  });
  it('splits at sentences and numbers every post within the limit', () => {
    const text = Array.from({ length: 12 }, (_, i) => `Sentence number ${i + 1} is here and it is fairly long.`).join(' ');
    const parts = splitThread(text, 120);
    expect(parts.length).toBeGreaterThan(3);
    for (const p of parts) expect(count(p)).toBeLessThanOrEqual(120);
    expect(parts[0].endsWith(` 1/${parts.length}`)).toBe(true);
    expect(parts.map((p) => p.replace(/ \d+\/\d+$/, '')).join(' ')).toBe(text);
  });
  it('cuts a very long word and keeps paragraphs together when they fit', () => {
    const parts = splitThread(`${'a'.repeat(70)}\n\nShort one.\n\nShort two.`, 40, false);
    expect(parts[0]).toBe('a'.repeat(40));
    expect(parts.at(-1)).toBe('Short one.\n\nShort two.');
  });
  it('counts emoji as one character', () => {
    expect(count('👍👍')).toBe(2);
  });
});
