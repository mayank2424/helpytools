import { describe, it, expect } from 'vitest';
import { groupPieces, estimate, countWords, countChars, countLines, showPiece } from './logic';

describe('token helpers', () => {
  it('estimates at 4 characters per token, rounding up', () => {
    expect(estimate('')).toBe(0);
    expect(estimate('abcd')).toBe(1);
    expect(estimate('abcde')).toBe(2);
  });
  it('counts words in any script', () => {
    expect(countWords('Hello, world! It\'s 2026.')).toBe(4);
    expect(countWords('héllo wörld')).toBe(2);
    expect(countWords('  ')).toBe(0);
  });
  it('counts characters as code points', () => {
    expect(countChars('a\u{1F44B}b')).toBe(3);
    expect(countLines('a\nb\r\nc')).toBe(3);
    expect(countLines('')).toBe(0);
  });
  it('groups byte pieces until they decode to whole characters', () => {
    const table: Record<string, string> = { '1': 'H', '2': '�', '3': '\u{1F44B}', '4': ' x' };
    const decode = (ids: number[]) => (ids.join(',') === '2,3' ? ' \u{1F44B}' : ids.map((i) => table[i]).join(''));
    expect(groupPieces([1, 2, 3, 4], decode)).toEqual([{ text: 'H', n: 1 }, { text: ' \u{1F44B}', n: 2 }, { text: ' x', n: 1 }]);
  });
  it('marks newlines and tabs', () => {
    expect(showPiece('a\n\tb')).toBe('a↵\n→b');
  });
});
