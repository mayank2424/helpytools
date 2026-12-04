import { describe, it, expect } from 'vitest';
import { runsToLines, linesToParas, toPlain, toMarkdown } from './logic';

const run = (str: string, x: number, y: number, w = str.length * 6, h = 12, eol = false) => ({ str, x, y, w, h, eol });

describe('text rebuild', () => {
  it('joins runs on a line and adds missing spaces', () => {
    const lines = runsToLines([run('Hello', 72, 700, 30), run('world', 108, 700, 30), run('Next', 72, 684)]);
    expect(lines.map((l) => l.text)).toEqual(['Hello world', 'Next']);
  });
  it('makes paragraphs from gaps and joins hyphenated words', () => {
    const lines = [
      { text: 'Big title', x: 72, y: 700, size: 36 },
      { text: 'First line of a para-', x: 72, y: 650, size: 12 },
      { text: 'graph continues.', x: 72, y: 634, size: 12 },
      { text: 'Second paragraph.', x: 72, y: 600, size: 12 },
    ];
    const p = linesToParas(lines);
    expect(p.map((x) => x.text)).toEqual(['Big title', 'First line of a paragraph continues.', 'Second paragraph.']);
    expect(toMarkdown([p])).toBe('## Page 1\n\n### Big title\n\nFirst line of a paragraph continues.\n\nSecond paragraph.\n');
    expect(toPlain([p])).toBe('Big title\n\nFirst line of a paragraph continues.\n\nSecond paragraph.\n');
    expect(toPlain([[{ text: 'A', size: 1 }], [{ text: 'B', size: 1 }]])).toBe('A\n\n\f\n\nB\n');
  });
});
