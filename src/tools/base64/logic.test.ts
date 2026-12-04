import { describe, it, expect } from 'vitest';
import { encodeBytes, encodeText, decodeToBytes, bytesToText, parseDataUrl, sniff } from './logic';

const te = (s: string) => new TextEncoder().encode(s);

describe('base64', () => {
  it('RFC 4648 test vectors', () => {
    const v: [string, string][] = [['', ''], ['f', 'Zg=='], ['fo', 'Zm8='], ['foo', 'Zm9v'], ['foob', 'Zm9vYg=='], ['fooba', 'Zm9vYmE='], ['foobar', 'Zm9vYmFy']];
    for (const [plain, b64] of v) {
      expect(encodeText(plain)).toBe(b64);
      expect(new TextDecoder().decode(decodeToBytes(b64))).toBe(plain);
    }
  });
  it('unicode text and URL-safe', () => {
    expect(encodeText('héllo wörld ✓')).toBe('aMOpbGxvIHfDtnJsZCDinJM=');
    expect(encodeBytes(new Uint8Array([0xfb, 0xff, 0xbf]))).toBe('+/+/');
    expect(encodeBytes(new Uint8Array([0xfb, 0xff, 0xbf]), { urlSafe: true })).toBe('-_-_');
    expect(encodeBytes(new Uint8Array([0xfb]), { urlSafe: true })).toBe('-w');
    expect(Array.from(decodeToBytes('-_-_'))).toEqual([0xfb, 0xff, 0xbf]);
    expect(Array.from(decodeToBytes('-w'))).toEqual([0xfb]);
  });
  it('wraps at 76 characters', () => {
    const out = encodeBytes(new Uint8Array(100));
    expect(encodeBytes(new Uint8Array(100), { wrap: true })).toBe(`${out.slice(0, 76)}\n${out.slice(76)}`);
  });
  it('ignores whitespace, tolerates missing padding', () => {
    expect(new TextDecoder().decode(decodeToBytes(' Zm9v\nYmE '))).toBe('fooba');
  });
  it('explains bad input', () => {
    expect(() => decodeToBytes('Zm9v!')).toThrow("The character '!' at position 5 is not valid Base64.");
    expect(() => decodeToBytes('Zm9vY')).toThrow('wrong length');
    expect(() => decodeToBytes('Zm=9v')).toThrow('An = sign can only appear at the end');
    expect(() => decodeToBytes('Zg===')).toThrow('at most two = signs');
  });
  it('large input round trip', () => {
    const b = new Uint8Array(50_000).map((_, i) => (i * 7) & 255);
    expect(decodeToBytes(encodeBytes(b))).toEqual(b);
  });
  it('text vs binary', () => {
    expect(bytesToText(te('hi\n'))).toBe('hi\n');
    expect(bytesToText(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(bytesToText(new Uint8Array([0x41, 0x00]))).toBeNull();
  });
  it('data URLs and sniffing', () => {
    expect(parseDataUrl('data:image/png;base64,iVBORw0K')).toEqual({ mime: 'image/png', data: 'iVBORw0K' });
    expect(parseDataUrl('data:text/plain;charset=utf-8;base64,aGk=')).toEqual({ mime: 'text/plain', data: 'aGk=' });
    expect(parseDataUrl('aGk=')).toBeNull();
    expect(sniff(decodeToBytes('iVBORw0KGgo='))).toEqual({ mime: 'image/png', ext: 'png' });
    expect(sniff(te('%PDF-1.7'))).toEqual({ mime: 'application/pdf', ext: 'pdf' });
    expect(sniff(new Uint8Array([1, 2, 3, 4]))).toEqual({ mime: 'application/octet-stream', ext: 'bin' });
  });
});
