import { describe, it, expect } from 'vitest';
import { parseBig, toBase, group, bitLength } from './logic';

describe('number base converter', () => {
  it('parses each base', () => {
    expect(parseBig('255', 10)).toBe(255n);
    expect(parseBig('0xFF', 16)).toBe(255n);
    expect(parseBig('1111_1111', 2)).toBe(255n);
    expect(parseBig('0o377', 8)).toBe(255n);
    expect(parseBig('73', 36)).toBe(255n);
    expect(parseBig('-zz', 36)).toBe(-1295n);
  });
  it('is BigInt safe', () => {
    const big = parseBig('123456789012345678901234567890', 10);
    expect(toBase(big, 16)).toBe('18ee90ff6c373e0ee4e3f0ad2');
    expect(toBase(parseBig('18EE90FF6C373E0EE4E3F0AD2', 16), 10)).toBe('123456789012345678901234567890');
    expect(toBase(parseBig('18ee90ff6c373e0ee4e3f0ad2', 16), 36)).toBe('byw97um9s91dlz68tsi');
  });
  it('formats', () => {
    expect(toBase(255n, 16, true)).toBe('FF');
    expect(group('11111111', 4)).toBe('1111 1111');
    expect(group('-1234567', 3, ',')).toBe('-1,234,567');
    expect(bitLength(255n)).toBe(8);
    expect(bitLength(-256n)).toBe(9);
  });
  it('explains bad digits', () => {
    expect(() => parseBig('129', 8)).toThrow('"9" is not a digit in base 8. Base 8 uses 0 to 7.');
    expect(() => parseBig('fg', 16)).toThrow('"g" is not a digit in base 16. Base 16 uses 0 to 9 and a to f.');
    expect(() => parseBig('0x10', 10)).toThrow('The 0x prefix means base 16');
    expect(() => parseBig('1.5', 10)).toThrow('Only whole numbers');
    expect(() => parseBig('', 10)).toThrow('Enter a number.');
    expect(() => parseBig('1', 37)).toThrow('from 2 to 36');
  });
});
