import { describe, it, expect } from 'vitest';
import { makePhrase, phraseBits, diceFor } from './logic';
import { EFF_WORDS } from './eff-words';

const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };

describe('passphrase generator', () => {
  it('ships the unmodified EFF large list', () => {
    expect(EFF_WORDS).toHaveLength(7776);
    expect(new Set(EFF_WORDS).size).toBe(7776);
    expect(EFF_WORDS[0]).toBe('abacus');
    expect(EFF_WORDS[7775]).toBe('zoom');
    expect(diceFor(0)).toBe('11111');
    expect(diceFor(7775)).toBe('66666');
  });
  it('builds phrases with options', () => {
    expect(makePhrase(EFF_WORDS, { words: 3, separator: '-', caps: 'none', number: false }, seq([0, 1, 7775]))).toBe('abacus-abdomen-zoom');
    expect(makePhrase(EFF_WORDS, { words: 2, separator: ' ', caps: 'first', number: true }, seq([0, 7775, 1, 4]))).toBe('Abacus Zoom4');
    expect(makePhrase(EFF_WORDS, { words: 2, separator: '', caps: 'all', number: false }, seq([0, 1]))).toBe('ABACUSABDOMEN');
    expect(() => makePhrase(EFF_WORDS, { words: 0, separator: '-', caps: 'none', number: false })).toThrow('between 1 and 20');
    for (let i = 0; i < 20; i++) expect(makePhrase(EFF_WORDS, { words: 6, separator: '.', caps: 'none', number: false }).split('.')).toHaveLength(6);
  });
  it('entropy', () => {
    expect(phraseBits({ words: 6, number: false }, 7776).toFixed(2)).toBe('77.55');
    expect(phraseBits({ words: 5, number: true }, 7776).toFixed(2)).toBe('70.27');
  });
});
