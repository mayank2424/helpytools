import { describe, it, expect } from 'vitest';
import { parseJson, stringify, processJson, codeFrame, JsonError, stats } from './logic';

const err = (t: string) => { try { parseJson(t); } catch (e) { return e as JsonError; } throw new Error('expected an error'); };

describe('json formatter', () => {
  it('formats with 2 spaces, keeps big numbers and escapes', () => {
    const r = processJson({ text: '{"id":12345678901234567890,"s":"caf\\u00e9","a":[1,2.50,{}],"e":[],"n":null,"t":true}', indent: '2', sortKeys: false });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.formatted).toBe('{\n  "id": 12345678901234567890,\n  "s": "caf\\u00e9",\n  "a": [\n    1,\n    2.50,\n    {}\n  ],\n  "e": [],\n  "n": null,\n  "t": true\n}');
    expect(r.minified).toBe('{"id":12345678901234567890,"s":"caf\\u00e9","a":[1,2.50,{}],"e":[],"n":null,"t":true}');
  });
  it('tabs, 4 spaces and sorted keys', () => {
    const ast = parseJson('{"b":1,"a":{"d":2,"c":3}}');
    expect(stringify(ast, '\t', true)).toBe('{\n\t"a": {\n\t\t"c": 3,\n\t\t"d": 2\n\t},\n\t"b": 1\n}');
    expect(stringify(ast, '    ')).toBe('{\n    "b": 1,\n    "a": {\n        "d": 2,\n        "c": 3\n    }\n}');
  });
  it('stats', () => {
    expect(stats(parseJson('{"a":[1,{"b":2}]}'))).toEqual({ keys: 2, arrays: 1, objects: 2, values: 5, depth: 3 });
  });
  it('reports line and column', () => {
    const e = err('{\n  "a": 1,\n  "b" 2\n}');
    expect(e.message).toBe("Expected ':' after the property name but found '2'.");
    expect([e.line, e.column]).toEqual([3, 7]);
  });
  it('explains common mistakes', () => {
    expect(err('{"a":1,}').message).toBe("Trailing comma: remove the ',' before '}'.");
    expect([err('{"a":1,}').line, err('{"a":1,}').column]).toEqual([1, 7]);
    expect(err('[1,2,]').message).toBe("Trailing comma: remove the ',' before ']'.");
    expect(err("{'a':1}").message).toBe('Property names must use double quotes, not single quotes.');
    expect(err('{a:1}').message).toBe("Property names must be in double quotes, found 'a'.");
    expect(err('// hi\n{}').message).toBe('Comments are not allowed in JSON.');
    expect(err('{"a":01}').message).toBe('Numbers cannot start with a leading zero.');
    expect(err('{"a":"x').message).toBe('This string is never closed: add the missing double quote.');
    expect(err('{"a":NaN}').message).toBe('NaN is not valid in JSON. Use null or a number.');
    expect(err('{"a":1} x').message).toBe("Unexpected 'x' after the end of the JSON value.");
    expect(err('{"a":[1,2}').message).toBe("Expected ',' or ']' after an array item but found '}'.");
    expect(err('{"a":1').message).toBe('The JSON ends too early: an object is not closed with }.');
    expect(err('').message).toBe('The input is empty.');
    expect(err('"a\tb"').message).toBe('Line breaks and tabs inside a string must be escaped (as \\n and \\t).');
    expect(err('"\\x"').message).toBe('Invalid escape sequence \\x in a string.');
  });
  it('accepts a BOM and scalar roots', () => {
    expect(stringify(parseJson('﻿  42 '), '  ')).toBe('42');
    expect(stringify(parseJson('"hi"'), '  ')).toBe('"hi"');
  });
  it('code frame points at the column', () => {
    expect(codeFrame('{\n  "b" 2\n}', 2, 6)).toBe('2 |   "b" 2\n         ^');
  });
  it('rejects absurd nesting without crashing', () => {
    expect(err('['.repeat(2100) + ']'.repeat(2100)).message).toMatch(/nested more than 2000 levels/);
  });
});
