import { describe, it, expect } from 'vitest';
import { parsePasted, splitMdRow, isMarkdownTable } from './logic';

describe('table generator parsing', () => {
  it('reads tab separated cells from a spreadsheet', () => {
    expect(parsePasted('Plan\tPrice\nFree\t$0\n')).toEqual({ rows: [['Plan', 'Price'], ['Free', '$0']], align: [] });
  });
  it('reads CSV with quotes', () => {
    expect(parsePasted('a,b\n"x, y",2').rows).toEqual([['a', 'b'], ['x, y', '2']]);
  });
  it('reads an existing Markdown table with alignment and escaped pipes', () => {
    expect(isMarkdownTable('| a | b |\n|:--|--:|\n| 1 | 2 |')).toBe(true);
    expect(parsePasted('| a | b |\n| :-: | --: |\n| x\\|y | 2 |')).toEqual({ rows: [['a', 'b'], ['x|y', '2']], align: ['center', 'right'] });
    expect(splitMdRow('|a|b|')).toEqual(['a', 'b']);
  });
});
