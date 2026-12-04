import { describe, it, expect } from 'vitest';
import { findMatches, replaceAll, buildPattern } from './logic';

describe('find and replace', () => {
  it('plain text is literal and case-insensitive by default', () => {
    expect(replaceAll('Cost: $5. cost: $6.', 'cost', 'Price', {})).toEqual({ text: 'Price: $5. Price: $6.', count: 2 });
    expect(replaceAll('a.b.c', '.', '$&', {}).text).toBe('a$&b$&c');
  });
  it('match case and whole words', () => {
    expect(findMatches('cat Cat category', 'cat', { caseSensitive: true }).total).toBe(2);
    expect(findMatches('cat Cat category', 'cat', { wholeWord: true }).total).toBe(2);
    expect(findMatches('café cafés', 'café', { wholeWord: true }).total).toBe(1);
  });
  it('regex with numbered and named groups', () => {
    expect(replaceAll('2024-03-15 and 2023-12-01', '(\\d{4})-(\\d{2})-(\\d{2})', '$3/$2/$1', { regex: true }).text).toBe('15/03/2024 and 01/12/2023');
    expect(replaceAll('John Smith', '(?<first>\\w+) (?<last>\\w+)', '$<last>, $<first>', { regex: true }).text).toBe('Smith, John');
    expect(replaceAll('a,b', ',', '\\n', { regex: true }).text).toBe('a\nb');
    expect(replaceAll('x1 x2', 'x(\\d)', '[$&|$1|$$]', { regex: true }).text).toBe('[x1|1|$] [x2|2|$]');
  });
  it('anchors work per line in regex mode', () => {
    expect(replaceAll('a\nb', '^', '> ', { regex: true }).text).toBe('a\nb');
    expect(replaceAll('a\nb', '^(.)', '> $1', { regex: true }).text).toBe('> a\n> b');
  });
  it('invalid regex gives a readable error', () => {
    expect(() => buildPattern('(', { regex: true })).toThrow(/not valid/);
  });
});
