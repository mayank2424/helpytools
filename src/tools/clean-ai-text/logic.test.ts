import { describe, it, expect } from 'vitest';
import { clean, scan, removeHidden, rejoinLines, convertQuotes, stripMarkdown, cleanTerminal, asciiPunctuation } from './logic';

describe('clean AI text', () => {
  it('finds and removes hidden characters but keeps emoji joiners', () => {
    const t = 'a\u200Bb\uFEFFc\u00ADd 👨\u200D👩 e\u00A0f \u001b[31mred\u001b[0m';
    const s = scan(t);
    expect(s.hidden.map((f) => [f.kind.short, f.count])).toEqual([['ANSI', 2], ['ZWSP', 1], ['BOM', 1], ['SHY', 1]]);
    expect(s.spaces.map((f) => [f.kind.short, f.count])).toEqual([['NBSP', 1]]);
    expect(removeHidden(t)).toEqual({ text: 'abcd 👨\u200D👩 e\u00A0f red', removed: 5 });
  });
  it('rejoins wrapped lines but keeps lists, headings and code', () => {
    const t = [
      '# Title',
      'This is a long line of prose that was wrapped by the',
      'terminal at a fixed width.',
      'Short line.',
      'Another.',
      '',
      '- item one that is fairly long and wraps over to the',
      '  next line here',
      '- item two',
      '',
      '```',
      'code line one',
      'code line two',
      '```',
    ].join('\n');
    const r = rejoinLines(t, 'smart');
    expect(r.text).toBe([
      '# Title',
      'This is a long line of prose that was wrapped by the terminal at a fixed width.',
      'Short line.',
      'Another.',
      '',
      '- item one that is fairly long and wraps over to the next line here',
      '- item two',
      '',
      '```',
      'code line one',
      'code line two',
      '```',
    ].join('\n'));
    expect(r.joined).toBe(2);
    expect(rejoinLines('one\ntwo\n\nthree', 'all').text).toBe('one two\n\nthree');
  });
  it('removes terminal markers and shared indentation', () => {
    expect(cleanTerminal('⏺ Done. Next\n  step here.\n\n  - a\n  - b').text).toBe('Done. Next\nstep here.\n\n- a\n- b');
    expect(cleanTerminal('│ hello │\n│ world │').text).toBe('hello\nworld');
  });
  it('converts quotes both ways, leaving code alone', () => {
    expect(convertQuotes('“Hi”, it’s', 'straight').text).toBe('"Hi", it\'s');
    expect(convertQuotes('"Hi", it\'s `a "b"`', 'curly').text).toBe('“Hi”, it’s `a "b"`');
  });
  it('dashes and ellipses to ASCII', () => {
    expect(asciiPunctuation('Wait\u2014what… pages 3\u20135').text).toBe('Wait - what... pages 3-5');
  });
  it('strips markdown', () => {
    expect(stripMarkdown('## Head\n**bold** and *it* and [link](http://x.y) `code`\n> quote\n* item\n| a | b |\n|---|---|\n| 1 | 2 |')).toBe('Head\nbold and it and link code\nquote\n- item\na\tb\n1\t2');
    expect(stripMarkdown('snake_case_name stays')).toBe('snake_case_name stays');
  });
  it('full clean with report', () => {
    const r = clean('⏺ Hello\u200B world.   \n\n\n\n  Bye\u00A0now.\n');
    expect(r.text).toBe('Hello world.\n\nBye now.\n');
    expect(r.report).toMatchObject({ hidden: 1, spaces: 1, trailing: 1, terminal: true, blankLines: 2 });
  });
});
