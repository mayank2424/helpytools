import { describe, it, expect } from 'vitest';
import { parseVersion, parseRange, compare, check, rangeText, maxSatisfying, fmt, type SemVer, type Range } from './logic';

const V = (s: string) => parseVersion(s) as SemVer;
const R = (s: string) => parseRange(s) as Range;
const sat = (v: string, r: string, pre = false) => check(V(v), R(r), pre).ok;

describe('semver parse and compare', () => {
  it('parses versions', () => {
    expect(V('v1.2.3-beta.1+sha.5')).toEqual({ major: 1, minor: 2, patch: 3, pre: ['beta', 1], build: ['sha', '5'] });
    expect(parseVersion('1.2')).toEqual({ error: '1.2 is not a full version. Write all three parts, like 1.2.0.' });
    expect(parseVersion('01.2.3')).toEqual({ error: '01.2.3 has a leading zero, which semver does not allow.' });
    expect(parseVersion('banana')).toEqual({ error: 'banana is not a valid version. A version looks like 1.4.2 or 2.0.0-beta.1.' });
  });
  it('orders per semver.org section 11', () => {
    const order = ['1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-alpha.beta', '1.0.0-beta', '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0-rc.1', '1.0.0'];
    for (let i = 1; i < order.length; i++) expect(compare(V(order[i - 1]), V(order[i]))).toBe(-1);
    expect(compare(V('1.0.0+a'), V('1.0.0+b'))).toBe(0);
    expect(compare(V('2.10.0'), V('2.9.0'))).toBe(1);
  });
});

describe('semver ranges', () => {
  it('desugars like node-semver', () => {
    expect(rangeText(R('^1.2.3'))).toBe('>=1.2.3 <2.0.0-0');
    expect(rangeText(R('^0.2.3'))).toBe('>=0.2.3 <0.3.0-0');
    expect(rangeText(R('^0.0.3'))).toBe('>=0.0.3 <0.0.4-0');
    expect(rangeText(R('^0.0.x'))).toBe('>=0.0.0 <0.1.0-0');
    expect(rangeText(R('^0.x'))).toBe('>=0.0.0 <1.0.0-0');
    expect(rangeText(R('^1.2.3-beta.2'))).toBe('>=1.2.3-beta.2 <2.0.0-0');
    expect(rangeText(R('~1.2.3'))).toBe('>=1.2.3 <1.3.0-0');
    expect(rangeText(R('~1.2'))).toBe('>=1.2.0 <1.3.0-0');
    expect(rangeText(R('~1'))).toBe('>=1.0.0 <2.0.0-0');
    expect(rangeText(R('~> 1.2'))).toBe('>=1.2.0 <1.3.0-0');
    expect(rangeText(R('1.2.x'))).toBe('>=1.2.0 <1.3.0-0');
    expect(rangeText(R('1.x || >=2.5.0'))).toBe('>=1.0.0 <2.0.0-0 || >=2.5.0');
    expect(rangeText(R('*'))).toBe('*');
    expect(rangeText(R(''))).toBe('*');
    expect(rangeText(R('1.2.3 - 2.3.4'))).toBe('>=1.2.3 <=2.3.4');
    expect(rangeText(R('1.2 - 2.3.4'))).toBe('>=1.2.0 <=2.3.4');
    expect(rangeText(R('1.2.3 - 2.3'))).toBe('>=1.2.3 <2.4.0-0');
    expect(rangeText(R('1.2.3 - 2'))).toBe('>=1.2.3 <3.0.0-0');
    expect(rangeText(R('>1'))).toBe('>=2.0.0');
    expect(rangeText(R('>1.2'))).toBe('>=1.3.0');
    expect(rangeText(R('<1.2'))).toBe('<1.2.0-0');
    expect(rangeText(R('<=1.2'))).toBe('<1.3.0-0');
    expect(rangeText(R('>= 1.2.3 < 2'))).toBe('>=1.2.3 <2.0.0-0');
    expect(rangeText(R('>*'))).toBe('<0.0.0-0');
  });
  it('satisfies', () => {
    const yes: [string, string][] = [['1.2.3', '1.0.0 - 2.0.0'], ['1.8.1', '^1.2.3'], ['0.1.2', '^0.1'], ['0.0.3', '^0.0.3'], ['1.2.3-beta.4', '^1.2.3-beta.2'],
      ['1.2.4', '~1.2.3'], ['1.9.0', '~1'], ['1.2.3', '1.2.x'], ['1.2.3', '*'], ['1.2.3', ''], ['2.0.0', '>1'], ['1.2.9', '<1.3'], ['1.3.5', '<=1.3'],
      ['0.9.0', '>=1.2.7 || <1.0.0'], ['2.9.9', '1.2.3 - 2'], ['1.2.3', '=1.2.3'], ['1.2.3', 'v1.2.3'], ['1.2.3-rc.1', '>=1.2.3-rc.0 <1.3.0']];
    const no: [string, string][] = [['2.0.0', '^1.2.3'], ['0.2.0', '^0.1'], ['0.0.4', '^0.0.3'], ['1.2.4-beta.2', '^1.2.3-beta.2'], ['1.3.0', '~1.2.3'],
      ['2.0.0', '~1'], ['1.3.0', '1.2.x'], ['1.2.3-alpha', '*'], ['1.9.9', '>1'], ['1.3.0-beta', '<1.3'], ['1.4.0', '<=1.3'], ['1.2.3', '>=1.2.7 || <1.0.0'],
      ['3.0.0', '1.2.3 - 2'], ['1.0.0', '>*'], ['2.0.0-alpha', '^1.2.3']];
    yes.forEach(([v, r]) => expect(sat(v, r), `${v} in ${r}`).toBe(true));
    no.forEach(([v, r]) => expect(sat(v, r), `${v} not in ${r}`).toBe(false));
    expect(sat('1.2.3-alpha', '*', true)).toBe(true);
    expect(sat('1.3.0-beta', '^1.2.3', true)).toBe(true);
  });
  it('explains', () => {
    expect(check(V('1.5.0'), R('^1.2.3'))).toEqual({ ok: true, set: 0, reason: '1.5.0 satisfies it: it is at least 1.2.3 and lower than 2.0.0 (its prereleases excluded).' });
    expect(check(V('2.1.0'), R('^1.2.3'))).toEqual({ ok: false, reason: '2.1.0 is not lower than 2.0.0 (its prereleases excluded).' });
    expect(check(V('1.3.0-beta.1'), R('^1.2.3')).reason).toBe('1.3.0-beta.1 is a prerelease. Prereleases only match when the range names a prerelease of the same 1.3.0 version, for example >=1.3.0-0. Turn on Include prereleases to allow it.');
    expect(check(V('1.5.0'), R('<1.0.0 || >=2.0.0')).reason).toBe('Set 1 (<1.0.0): 1.5.0 is not lower than 1.0.0. Set 2 (>=2.0.0): 1.5.0 is not at least 2.0.0.');
    expect(R('^1.2.3').sets[0].notes[0]).toBe('^1.2.3 allows updates that do not change the left-most non-zero number: the major version (1) stays the same. That is 1.2.3 or newer, below 2.0.0.');
  });
  it('range errors and max satisfying', () => {
    expect(parseRange('>=banana')).toEqual({ error: '"banana" is not a version or version pattern. Use forms like 1.2.3, 1.2, 1.x or *.' });
    expect(parseRange('>=')).toEqual({ error: '">=" is an operator without a version. Write it like >=1.2.3.' });
    const list = ['1.2.0', '1.9.4', '2.0.0', '1.10.0-beta'].map(V);
    expect(fmt(maxSatisfying(list, R('^1.2'))!)).toBe('1.9.4');
  });
});
