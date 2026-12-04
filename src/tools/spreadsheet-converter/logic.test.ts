import { describe, it, expect } from 'vitest';
import { jsonToTables, checkSignature, safeSheetName, outName } from './logic';

describe('spreadsheet converter helpers', () => {
  it('turns JSON into tables', () => {
    expect(jsonToTables('[{"a":1,"b":"x"},{"b":"y","c":true}]')).toEqual([{ name: 'Sheet1', rows: [['a', 'b', 'c'], [1, 'x', ''], ['', 'y', true]] }]);
    expect(jsonToTables('[[1,2],[3,4]]')[0].rows).toEqual([[1, 2], [3, 4]]);
    expect(jsonToTables('{"People":[{"n":"A"}],"Pets":[{"n":"Rex"}]}').map((t) => t.name)).toEqual(['People', 'Pets']);
    expect(jsonToTables('[{"tags":["a"]}]')[0].rows[1]).toEqual(['["a"]']);
    expect(() => jsonToTables('{"a":')).toThrow(/not valid JSON/);
    expect(() => jsonToTables('42')).toThrow(/single value/);
  });
  it('checks file signatures', () => {
    expect(checkSignature('a.xlsx', new Uint8Array([0x50, 0x4b, 3, 4]))).toBeNull();
    expect(checkSignature('a.xlsx', new Uint8Array([1, 2, 3, 4]))).toMatch(/not a valid Excel file/);
    expect(checkSignature('a.xls', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]))).toBeNull();
  });
  it('names sheets and files', () => {
    expect(safeSheetName('Q1: [draft] / final?')).toBe('Q1   draft    final');
    expect(outName('book', 'Sales 2024', 'csv')).toBe('book-Sales-2024.csv');
    expect(outName('book', null, 'json')).toBe('book.json');
  });
});
