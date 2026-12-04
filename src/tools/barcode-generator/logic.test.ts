import { describe, it, expect } from 'vitest';
import { C128_PATTERNS, code128Values, code128, checkDigit, ean13Digits, upcaDigits, ean13, encode, barcodeSvg } from './logic';

describe('barcode generator', () => {
  it('has a sound Code 128 table: 107 different patterns, 11 modules each, bars an even width', () => {
    expect(C128_PATTERNS.length).toBe(107);
    expect(new Set(C128_PATTERNS).size).toBe(107);
    C128_PATTERNS.slice(0, 106).forEach((p, i) => {
      expect(p.length, `value ${i}`).toBe(6);
      const d = [...p].map(Number);
      expect(d.reduce((a, b) => a + b, 0), `value ${i}`).toBe(11);
      expect((d[0] + d[2] + d[4]) % 2, `value ${i}`).toBe(0);
    });
    expect([...C128_PATTERNS[106]].map(Number).reduce((a, b) => a + b, 0)).toBe(13);
  });
  it('encodes Code 128 with the right start, check and stop', () => {
    // "PJJ123C" in set B: 104 + 48*1 + 42*2 + 42*3 + 17*4 + 18*5 + 19*6 + 35*7 = 879, and 879 mod 103 is 55.
    expect(code128Values('PJJ123C')).toEqual([104, 48, 42, 42, 17, 18, 19, 35, 55, 106]);
    // All digits, even count: set C, two digits per symbol.
    expect(code128Values('123456').slice(0, 4)).toEqual([105, 12, 34, 56]);
    expect(code128('A').length).toBe(11 * 3 + 13);
    expect(() => code128Values('')).toThrow();
    expect(() => code128Values('café')).toThrow();
  });
  it('switches to digit pairs inside mixed text and back', () => {
    const v = code128Values('AB123456CD');
    expect(v.slice(0, 9)).toEqual([104, 33, 34, 99, 12, 34, 56, 100, 35]);
  });
  it('works out and checks EAN and UPC check digits', () => {
    expect(checkDigit('400638133393')).toBe(1);
    expect(ean13Digits('400638133393')).toBe('4006381333931');
    expect(ean13Digits('4006381333931')).toBe('4006381333931');
    expect(() => ean13Digits('4006381333932')).toThrow(/should be 1/);
    expect(upcaDigits('03600029145')).toBe('036000291452');
    expect(() => ean13Digits('12ab')).toThrow();
  });
  it('builds 95 modules for EAN-13 with guard bars, and draws SVG', () => {
    const m = ean13('4006381333931');
    expect(m.length).toBe(95);
    expect(m.startsWith('101')).toBe(true);
    expect(m.slice(45, 50)).toBe('01010');
    expect(m.endsWith('101')).toBe(true);
    const svg = barcodeSvg(encode('upca', '03600029145'));
    expect(svg).toContain('036000291452');
    expect(svg.startsWith('<svg')).toBe(true);
  });
});
