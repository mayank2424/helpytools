import { describe, it, expect } from 'vitest';
import { randomInt, password, passwordBits, passphrase, phraseBits, poolFor, strength } from './logic';
import { WORDS } from './words';

const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };

describe('password generator', () => {
  it('rejection sampling skips values in the biased tail', () => {
    // n = 3: limit = floor(2^32 / 3) * 3 = 4294967295, so 4294967295 itself is rejected.
    expect(randomInt(3, seq([4294967295, 7]))).toBe(1);
    expect(randomInt(10, seq([4294967290, 4294967295, 25]))).toBe(5);
    expect(randomInt(1, seq([123]))).toBe(0);
  });
  it('is roughly uniform', () => {
    const counts = new Array(6).fill(0);
    for (let i = 0; i < 60000; i++) counts[randomInt(6)]++;
    counts.forEach((c) => { expect(c).toBeGreaterThan(9400); expect(c).toBeLessThan(10600); });
  });
  it('builds pools and respects options', () => {
    expect(poolFor({ sets: ['digits'], avoidLookalike: true })).toEqual(['23456789']);
    expect(password({ length: 8, sets: ['digits'], avoidLookalike: false, requireEach: false }, seq([0, 1, 2, 3, 4, 5, 6, 7]))).toBe('01234567');
    for (let i = 0; i < 50; i++) {
      const p = password({ length: 12, sets: ['lower', 'upper', 'digits', 'symbols'], avoidLookalike: true, requireEach: true });
      expect(p).toHaveLength(12);
      expect(p).toMatch(/[a-z]/); expect(p).toMatch(/[A-Z]/); expect(p).toMatch(/[0-9]/); expect(p).toMatch(/[^A-Za-z0-9]/);
      expect(p).not.toMatch(/[Il1O0o]/);
    }
    expect(() => password({ length: 8, sets: [], avoidLookalike: false, requireEach: true })).toThrow('Pick at least one kind of character.');
  });
  it('hex set gives lowercase hexadecimal strings with 4 bits per character', () => {
    expect(poolFor({ sets: ['hex'], avoidLookalike: false })).toEqual(['0123456789abcdef']);
    expect(password({ length: 4, sets: ['hex'], avoidLookalike: false, requireEach: true }, seq([0, 9, 10, 15]))).toBe('09af');
    for (let i = 0; i < 20; i++) expect(password({ length: 32, sets: ['hex'], avoidLookalike: false, requireEach: true })).toMatch(/^[0-9a-f]{32}$/);
    expect(passwordBits(32, 16)).toBe(128);
  });
  it('entropy figures', () => {
    expect(passwordBits(16, 94).toFixed(2)).toBe('104.87');
    expect(passwordBits(8, 10).toFixed(2)).toBe('26.58');
    expect(phraseBits({ words: 6, separator: '-', capitalize: false, addNumber: false }, 7776).toFixed(2)).toBe('77.55');
    expect(phraseBits({ words: 4, separator: '-', capitalize: true, addNumber: true }, 7776).toFixed(2)).toBe('57.02');
    expect(strength(30).label).toBe('Weak');
    expect(strength(77.5).label).toBe('Strong');
    expect(strength(105).label).toBe('Very strong');
  });
  it('word list is 7776 unique lowercase words', () => {
    expect(WORDS).toHaveLength(7776);
    expect(new Set(WORDS).size).toBe(7776);
    WORDS.forEach((w) => expect(w).toMatch(/^[a-z]{4,6}$/));
  });
  it('passphrases', () => {
    const list = ['apple', 'brick', 'cloud'];
    expect(passphrase(list, { words: 3, separator: '-', capitalize: false, addNumber: false }, seq([0, 1, 2]))).toBe('apple-brick-cloud');
    expect(passphrase(list, { words: 2, separator: ' ', capitalize: true, addNumber: true }, seq([2, 0, 1, 7]))).toBe('Cloud Apple7');
  });
});
