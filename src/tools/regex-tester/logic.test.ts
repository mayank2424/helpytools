import { describe, it, expect } from 'vitest';
import { runRegex, explainRegex, supportedFlags, groupNames } from './logic';

describe('regex matching', () => {
  it('finds all matches with groups and named groups', () => {
    const r = runRegex({ pattern: '(?<user>\\w+)@(\\w+)\\.com', flags: 'g', text: 'a@b.com, cc@dd.com' });
    expect(r.groupCount).toBe(2);
    expect(r.matches).toEqual([
      { index: 0, end: 7, text: 'a@b.com', groups: ['a', 'b'], named: [['user', 'a']] },
      { index: 9, end: 18, text: 'cc@dd.com', groups: ['cc', 'dd'], named: [['user', 'cc']] },
    ]);
  });
  it('first match only without g, empty matches do not loop', () => {
    expect(runRegex({ pattern: '\\d', flags: '', text: 'a1b2' }).matches.map((m) => m.text)).toEqual(['1']);
    expect(runRegex({ pattern: 'x*', flags: 'g', text: 'ab' }).matches.map((m) => m.index)).toEqual([0, 1, 2]);
    expect(runRegex({ pattern: '(a)|b', flags: 'g', text: 'b' }).matches[0].groups).toEqual([null]);
  });
  it('replaces and limits', () => {
    expect(runRegex({ pattern: '(\\w+) (\\w+)', flags: '', text: 'Asha Rao', replace: '$2, $1' }).replaced).toBe('Rao, Asha');
    const r = runRegex({ pattern: '.', flags: 'g', text: 'abcdef', limit: 3 });
    expect([r.matches.length, r.truncated]).toEqual([3, true]);
  });
  it('throws on a bad pattern', () => {
    expect(() => runRegex({ pattern: '(', flags: 'g', text: '' })).toThrow(SyntaxError);
  });
  it('names groups in order', () => {
    expect(groupNames('(a)(?:b)(?<x>c)[(](?=d)\\((?<y>e)')).toEqual([null, 'x', 'y']);
  });
  it('knows the basic flags', () => {
    expect(supportedFlags()).toEqual(expect.arrayContaining(['g', 'i', 'm', 's', 'u', 'y']));
  });
});

describe('regex explanation', () => {
  it('explains common tokens', () => {
    expect(explainRegex('^(?<year>\\d{4})-[0-9a-f]+?\\.txt$')).toEqual([
      { token: '^', text: 'the start of the text', depth: 0 },
      { token: '(?<year>', text: 'start of group 1, named year', depth: 0 },
      { token: '\\d', text: 'a digit (0 to 9)', depth: 1 },
      { token: '{4}', text: 'exactly 4 times, as many as possible', depth: 1 },
      { token: ')', text: 'end of the group', depth: 0 },
      { token: '-', text: 'the character "-"', depth: 0 },
      { token: '[0-9a-f]', text: 'one of: 0 to 9, a to f', depth: 0 },
      { token: '+?', text: 'one or more times, as few as possible (lazy)', depth: 0 },
      { token: '.txt', text: 'the text ".txt"', depth: 0 },
      { token: '$', text: 'the end of the text', depth: 0 },
    ]);
  });
  it('splits the last literal before a quantifier and reads classes', () => {
    expect(explainRegex('ab+|[^\\s,]').map((t) => `${t.token} = ${t.text}`)).toEqual([
      'a = the character "a"', 'b = the character "b"', '+ = one or more times, as many as possible', '| = or', '[^\\s,] = any character except whitespace character (space, tab, line break), ,',
    ]);
    expect(explainRegex('.', 's')[0].text).toBe('any character, including line breaks');
    expect(explainRegex('(?:x)(?=y)\\1')[0].text).toBe('start of a group that is not captured');
  });
});
