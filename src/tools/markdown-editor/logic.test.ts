import { describe, it, expect } from 'vitest';
import { wrap, prefixLines, heading, link, codeBlock } from './logic';

describe('markdown editor toolbar', () => {
  it('wraps and unwraps the selection', () => {
    expect(wrap('hello world', 6, 11, '**')).toEqual({ text: 'hello **world**', start: 8, end: 13 });
    expect(wrap('hello **world**', 8, 13, '**')).toEqual({ text: 'hello world', start: 6, end: 11 });
    expect(wrap('ab', 1, 1, '*', '*', 'x')).toEqual({ text: 'a*x*b', start: 2, end: 3 });
  });
  it('prefixes lines and toggles off', () => {
    expect(prefixLines('a\nb', 0, 3, '- ').text).toBe('- a\n- b');
    expect(prefixLines('- a\n- b', 0, 7, '- ').text).toBe('a\nb');
    expect(prefixLines('a\nb', 0, 3, (i) => `${i + 1}. `).text).toBe('1. a\n2. b');
  });
  it('headings, links and code', () => {
    expect(heading('Title\nnext', 2, 2, 2).text).toBe('## Title\nnext');
    expect(heading('## Title', 3, 3, 2).text).toBe('Title');
    expect(link('see docs', 4, 8)).toEqual({ text: 'see [docs](https://)', start: 11, end: 19 });
    expect(codeBlock('x', 0, 1).text).toBe('`x`');
    expect(codeBlock('a\nb', 0, 3).text).toBe('```\na\nb\n```\n');
  });
});
