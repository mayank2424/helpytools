import { describe, it, expect } from 'vitest';
import { parseRows, fillAll, toJsonl, toTxt, zipName } from './logic';

describe('parseRows', () => {
  it('reads CSV with quotes', () => {
    const r = parseRows('name,topic\nAsha,"tea, chai"\nBo,coffee\n');
    expect(r.kind).toBe('csv');
    expect(r.columns).toEqual(['name', 'topic']);
    expect(r.rows).toEqual([{ name: 'Asha', topic: 'tea, chai' }, { name: 'Bo', topic: 'coffee' }]);
  });
  it('reads a JSON array and JSON Lines', () => {
    expect(parseRows('[{"a":1,"b":{"c":true}},{"a":null,"d":"x"}]')).toEqual({ kind: 'json', columns: ['a', 'b', 'd'], rows: [{ a: '1', b: '{"c":true}' }, { a: '', d: 'x' }] });
    expect(parseRows('{"a":"x"}\n{"a":"y"}\n')).toEqual({ kind: 'jsonl', columns: ['a'], rows: [{ a: 'x' }, { a: 'y' }] });
  });
  it('explains bad input', () => {
    expect(() => parseRows('')).toThrow('no rows');
    expect(() => parseRows('[1,2]')).toThrow('must be an object');
    expect(() => parseRows('{"a":1}\n{oops}')).toThrow('Line 2 is not valid JSON.');
    expect(() => parseRows('only,header')).toThrow('header line');
    expect(() => parseRows('[{"a":')).toThrow('could not be read');
  });
});

describe('fillAll', () => {
  const data = parseRows('name,topic,extra\nAsha,tea,1\nBo,,2\n');
  it('fills one prompt per row and reports gaps', () => {
    const r = fillAll('Write to {{name}} about {{topic}} and {{missing}}.', data);
    expect(r.prompts).toEqual(['Write to Asha about tea and {{missing}}.', 'Write to Bo about  and {{missing}}.']);
    expect(r.missingColumns).toEqual(['missing']);
    expect(r.unusedColumns).toEqual(['extra']);
    expect(r.emptyCells).toBe(1);
  });
  it('exports JSONL, TXT and ZIP names', () => {
    expect(toJsonl(['p1', 'p2'], data.rows, 'name')).toBe('{"id":"Asha","prompt":"p1"}\n{"id":"Bo","prompt":"p2"}\n');
    expect(toJsonl(['p1'], data.rows)).toBe('{"id":"1","prompt":"p1"}\n');
    expect(toTxt(['a', 'b'])).toBe('a\n-----\nb\n');
    expect(zipName(0, 5)).toBe('prompt-001.txt');
    expect(zipName(41, 1200)).toBe('prompt-0042.txt');
  });
});
