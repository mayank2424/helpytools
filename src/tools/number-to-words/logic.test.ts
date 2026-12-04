import { describe, it, expect } from 'vitest';
import { parseNumberText, intToWords, intToIndianWords, toOrdinalWords, ordinalSuffix, numberToWords, chequeWords, groupDigits, CURRENCIES } from './logic';

const P = (s: string) => parseNumberText(s)!;
const cur = (c: string) => CURRENCIES.find((x) => x.code === c)!;

describe('international words', () => {
  it('cardinals', () => {
    expect(intToWords(0n)).toBe('zero');
    expect(intToWords(13n)).toBe('thirteen');
    expect(intToWords(40n)).toBe('forty');
    expect(intToWords(99n)).toBe('ninety-nine');
    expect(intToWords(100n)).toBe('one hundred');
    expect(intToWords(1234n)).toBe('one thousand two hundred thirty-four');
    expect(intToWords(1000005n)).toBe('one million five');
    expect(intToWords(2000000000n)).toBe('two billion');
    expect(intToWords(999999999999999999999n)).toBe('nine hundred ninety-nine quintillion nine hundred ninety-nine quadrillion nine hundred ninety-nine trillion nine hundred ninety-nine billion nine hundred ninety-nine million nine hundred ninety-nine thousand nine hundred ninety-nine');
  });
  it('British and', () => {
    expect(intToWords(1234n, { and: true })).toBe('one thousand two hundred and thirty-four');
    expect(intToWords(1005n, { and: true })).toBe('one thousand and five');
    expect(intToWords(300n, { and: true })).toBe('three hundred');
  });
  it('ordinals', () => {
    expect(toOrdinalWords(intToWords(1n))).toBe('first');
    expect(toOrdinalWords(intToWords(2n))).toBe('second');
    expect(toOrdinalWords(intToWords(12n))).toBe('twelfth');
    expect(toOrdinalWords(intToWords(20n))).toBe('twentieth');
    expect(toOrdinalWords(intToWords(21n))).toBe('twenty-first');
    expect(toOrdinalWords(intToWords(100n))).toBe('one hundredth');
    expect(toOrdinalWords(intToWords(1003n))).toBe('one thousand third');
    expect(toOrdinalWords('zero')).toBe('zeroth');
    expect([1n, 2n, 3n, 4n, 11n, 12n, 13n, 21n, 22n, 111n, 1002n].map(ordinalSuffix)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '111th', '1002nd']);
  });
  it('signs and decimals', () => {
    expect(numberToWords(P('-42.05'))).toBe('minus forty-two point zero five');
    expect(numberToWords(P('0.5'))).toBe('zero point five');
    expect(numberToWords(P('-0'))).toBe('zero');
  });
});

describe('Indian words', () => {
  it('lakh and crore', () => {
    expect(intToIndianWords(100000n)).toBe('one lakh');
    expect(intToIndianWords(123456n)).toBe('one lakh twenty-three thousand four hundred fifty-six');
    expect(intToIndianWords(12345678n)).toBe('one crore twenty-three lakh forty-five thousand six hundred seventy-eight');
    expect(intToIndianWords(1000000000000n)).toBe('one lakh crore');
    expect(intToIndianWords(250000000n)).toBe('twenty-five crore');
    expect(groupDigits('12345678', 'indian')).toBe('1,23,45,678');
    expect(groupDigits('12345678', 'intl')).toBe('12,345,678');
  });
});

describe('cheque wording', () => {
  it('rupees', () => {
    expect(chequeWords(P('123456.78'), cur('INR'))).toBe('Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Seventy Eight Paise Only');
    expect(chequeWords(P('5000'), cur('INR'))).toBe('Rupees Five Thousand Only');
  });
  it('dollars and pounds', () => {
    expect(chequeWords(P('1234.56'), cur('USD'))).toBe('One Thousand Two Hundred Thirty-Four Dollars and Fifty-Six Cents Only');
    expect(chequeWords(P('1234.56'), cur('USD'), 'fraction')).toBe('One Thousand Two Hundred Thirty-Four and 56/100 Dollars');
    expect(chequeWords(P('1.01'), cur('USD'))).toBe('One Dollar and One Cent Only');
    expect(chequeWords(P('250.5'), cur('GBP'), 'words', { and: true })).toBe('Two Hundred and Fifty Pounds and Fifty Pence Only');
    expect(chequeWords(P('9.999'), cur('EUR'))).toBe('Ten Euros Only');
    expect(chequeWords(P('-5'), cur('USD'))).toBe(null);
  });
});

describe('parsing', () => {
  it('accepts grouped numbers and rejects junk', () => {
    expect(P('1,23,456').int).toBe(123456n);
    expect(P('007').intStr).toBe('7');
    expect(P('.5').frac).toBe('5');
    expect(parseNumberText('1e5')).toBe(null);
    expect(parseNumberText('abc')).toBe(null);
    expect(parseNumberText('1'.repeat(22))).toBe(null);
  });
});
