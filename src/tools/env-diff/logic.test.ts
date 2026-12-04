import { describe, it, expect } from 'vitest';
import { parseEnv, diffEnv, report, mask, counts } from './logic';

describe('env parsing', () => {
  it('handles quotes, export, comments and multi-line values', () => {
    const p = parseEnv([
      '# a comment', 'export A=1', 'B = "two words" # note', "C='lit\\n eral'", 'D=x # inline', 'E=a#b', 'F="line1\\nline2"',
      'G="multi', 'line"', 'H=', 'I=`back`', '', 'bad line',
    ].join('\n'));
    const v = Object.fromEntries([...p.entries].map(([k, e]) => [k, e.value]));
    expect(v).toEqual({ A: '1', B: 'two words', C: 'lit\\n eral', D: 'x', E: 'a#b', F: 'line1\nline2', G: 'multi\nline', H: '', I: 'back' });
    expect(p.errors).toEqual([{ line: 13, message: 'Line 13: expected KEY=value, found "bad line".' }]);
    expect(p.entries.get('H')!.line).toBe(10);
  });
  it('reports unclosed quotes and duplicates', () => {
    expect(parseEnv('A="open\nB=2').errors[0].message).toBe('Line 1: the quoted value of A is never closed.');
    expect(parseEnv('A=1\nA=2').duplicates).toEqual(['A']);
    expect(parseEnv('1A=2').errors[0].message).toBe('Line 1: "1A" is not a valid variable name.');
  });
});

describe('env diff', () => {
  const a = parseEnv('APP=fnrow\nDEBUG=true\nKEY=abc123\nPORT=3000').entries;
  const b = parseEnv('APP=fnrow\nDEBUG=false\nPORT=3000\nDSN=x').entries;
  const rows = diffEnv(a, b);
  it('finds added, removed and changed', () => {
    expect(rows.map((r) => `${r.status}:${r.key}`)).toEqual(['same:APP', 'changed:DEBUG', 'removed:KEY', 'same:PORT', 'added:DSN']);
    expect(counts(rows)).toEqual({ added: 1, removed: 1, changed: 1, same: 2 });
  });
  it('masks by default', () => {
    expect(mask('abc123')).toBe('\u2022\u2022\u2022\u2022\u2022\u2022 (6 chars)');
    expect(mask('')).toBe('(empty)');
    expect(report(rows, false)).toBe('~ DEBUG: \u2022\u2022\u2022\u2022 (4 chars) -> \u2022\u2022\u2022\u2022\u2022 (5 chars)\n- KEY = \u2022\u2022\u2022\u2022\u2022\u2022 (6 chars)\n+ DSN = \u2022\u2022\u2022\u2022 (1 char)');
    expect(report(rows, true)).toBe('~ DEBUG: "true" -> "false"\n- KEY = "abc123"\n+ DSN = "x"');
  });
});
