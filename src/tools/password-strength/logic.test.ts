import { describe, it, expect } from 'vitest';
import { estimate, buildLists, score, crackTimes, humanTime, unLeet, poolSize, keyboardGuessesLog10 } from './logic';
import { COMMON } from './common';
import { EFF_WORDS } from '../passphrase-generator/eff-words';

const lists = buildLists(COMMON, EFF_WORDS);
const est = (p: string) => estimate(p, lists, 2026);

describe('password strength', () => {
  it('bundles 10,000 common passwords, most common first', () => {
    expect(COMMON.length).toBe(10001);
    expect(COMMON.slice(0, 3)).toEqual(['password', '123456', '12345678']);
    expect(lists.common.get('qwerty')).toBe(5);
  });

  it('common passwords are very weak, even with capitals and symbol swaps', () => {
    expect(est('password').log10).toBe(0);
    expect(score(est('password').log10)).toBe(0);
    expect(est('password').parts[0].kind).toBe('common');
    const leet = est('P@ssw0rd');
    expect(leet.parts.map((p) => p.kind)).toEqual(['common']);
    expect(score(leet.log10)).toBe(0);
    expect(score(est('drowssap').log10)).toBe(0); // reversed
  });

  it('finds keyboard walks, sequences, repeats and dates', () => {
    expect(est('zxcvbnm,./').parts.map((p) => p.kind)).toEqual(['keyboard']);
    expect(est('1qaz2wsx').parts.some((p) => p.kind === 'common' || p.kind === 'keyboard')).toBe(true);
    expect(est('abcdefgh').parts.map((p) => p.kind)).toEqual(['sequence']);
    expect(est('abcdefgh').log10).toBeCloseTo(Math.log10(4 * 8), 6);
    expect(est('xkxkxkxkxkxk').parts.map((p) => p.kind)).toEqual(['repeat']);
    expect(est('14/07/1989').parts.map((p) => p.kind)).toEqual(['date']);
    expect(est('14/07/1989').log10).toBeCloseTo(Math.log10(37 * 365 * 4), 6);
    const mixed = est('Sunshine1987!');
    expect(mixed.parts.map((p) => p.kind)).toContain('year');
    expect(score(mixed.log10)).toBeLessThanOrEqual(2);
  });

  it('random strings score by brute force', () => {
    const r = est('vQ7#mZ2!pL9x');
    expect(r.pool).toBe(95);
    expect(r.parts.map((p) => p.kind)).toEqual(['brute']);
    expect(r.log10).toBeCloseTo(12 * Math.log10(95), 6);
    expect(score(r.log10)).toBe(4);
    // Five random EFF words: each word costs 7776 guesses, times 5! for the order of parts.
    const ph = est('ladder-oxidize-pursuit-thrive-mascot');
    expect(ph.bits).toBeGreaterThan(60);
    expect(score(ph.log10)).toBe(4);
  });

  it('helpers', () => {
    expect(poolSize('abc')).toBe(26);
    expect(poolSize('aB3$')).toBe(95);
    expect(unLeet('p@55').map((v) => v.word)).toContain('pass');
    expect(humanTime(-1)).toBe('less than a second');
    expect(humanTime(Math.log10(7200))).toBe('about 2 hours');
    expect(humanTime(Math.log10(86400 * 365.25 * 5000))).toBe('more than 1,000 years');
    const t = crackTimes(Math.log10(2e10));
    expect(t.map((x) => x.id)).toEqual(['online-throttled', 'online', 'offline-slow', 'offline-fast']);
    expect(t[3].expected).toBe('about 1 second');
    expect(t[3].worst).toBe('about 2 seconds');
    expect(keyboardGuessesLog10(6, 1, 0)).toBeGreaterThan(3);
  });
});
