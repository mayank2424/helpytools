import { describe, it, expect } from 'vitest';
import { parseCsv, toCsv, detectDelimiter, sortOrder, compareCells, colName } from './logic';

describe('CSV', () => {
  it('parses quotes, doubled quotes, line breaks and CRLF', () => {
    expect(parseCsv('a,"b,c","d ""e"""\r\n"x\ny",2,\n')).toEqual([['a', 'b,c', 'd "e"'], ['x\ny', '2', '']]);
    expect(parseCsv('\uFEFFh1;h2\n1;2', ';')).toEqual([['h1', 'h2'], ['1', '2']]);
  });
  it('round trips', () => {
    const rows = [['a', 'b,c'], ['"q"', 'line\nbreak'], [' pad', '']];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
    expect(toCsv([['a', 'b']], '\t', '\n')).toBe('a\tb\n');
  });
  it('detects the delimiter', () => {
    expect(detectDelimiter('a;b;c\n1;2;3\n4;5,5;6')).toBe(';');
    expect(detectDelimiter('a\tb\n1\t2')).toBe('\t');
    expect(detectDelimiter('a,b\n1,2')).toBe(',');
    expect(detectDelimiter('a|b|c\n1|2|3')).toBe('|');
  });
  it('sorts numbers by value with empty cells last', () => {
    const rows = [['10'], ['9'], [''], ['1,200'], ['abc']];
    expect(sortOrder(rows, 0, 1)).toEqual([1, 0, 3, 4, 2]);
    expect(sortOrder(rows, 0, -1)).toEqual([4, 3, 0, 1, 2]);
    expect(compareCells('file2', 'file10')).toBeLessThan(0);
  });
  it('names columns like a spreadsheet', () => {
    expect([0, 25, 26, 701, 702].map(colName)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA']);
  });
});
