import { describe, it, expect } from 'vitest';
import { toRoman, fromRoman, breakdown } from './logic';

describe('roman numerals', () => {
  it('to Roman', () => {
    expect([1, 4, 9, 14, 40, 90, 400, 1994, 2026, 3999].map(toRoman)).toEqual(['I', 'IV', 'IX', 'XIV', 'XL', 'XC', 'CD', 'MCMXCIV', 'MMXXVI', 'MMMCMXCIX']);
    expect(toRoman(0)).toBe(null);
    expect(toRoman(4000)).toBe(null);
    expect(toRoman(2.5)).toBe(null);
  });
  it('from Roman', () => {
    expect(fromRoman('mcmxciv')).toEqual({ ok: true, value: 1994 });
    expect(fromRoman('MMXXVI')).toEqual({ ok: true, value: 2026 });
    expect(fromRoman('MMMCMXCIX')).toEqual({ ok: true, value: 3999 });
  });
  it('round trips every value', () => {
    for (let n = 1; n <= 3999; n++) expect(fromRoman(toRoman(n)!)).toEqual({ ok: true, value: n });
  });
  it('rejects non standard forms with a suggestion', () => {
    expect(fromRoman('IIII')).toEqual({ ok: false, error: 'IIII is not a standard Roman numeral.', suggestion: 'Did you mean IV (4)?' });
    expect(fromRoman('IC')).toEqual({ ok: false, error: 'IC is not a standard Roman numeral.', suggestion: 'Did you mean XCIX (99)?' });
    expect(fromRoman('VV')).toEqual({ ok: false, error: 'VV is not a standard Roman numeral.', suggestion: 'Did you mean X (10)?' });
    expect(fromRoman('MMMM')).toEqual({ ok: false, error: 'MMMM is not a standard Roman numeral between I and MMMCMXCIX (1 to 3999).' });
    expect(fromRoman('X1')).toEqual({ ok: false, error: '"1" is not a Roman numeral letter. Use I, V, X, L, C, D and M.' });
  });
  it('breakdown', () => {
    expect(breakdown(1994).map((b) => b.symbol)).toEqual(['M', 'CM', 'XC', 'IV']);
  });
});
