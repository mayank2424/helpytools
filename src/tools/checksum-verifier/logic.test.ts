import { describe, it, expect } from 'vitest';
import { parseExpected, parseToken, firstDiff, sameHash } from './logic';

const SHA256 = 'f393336c9e6cdc2307dd33bd775825202a68f607a3e38d2ae72c13500c2e09f9';

describe('checksum verifier', () => {
  it('detects algorithms by hex length', () => {
    expect(parseToken('394b3c68')).toEqual({ algo: 'crc32', hex: '394b3c68', from: 'hex' });
    expect(parseToken('41A469F5C0ED0619A1C3FF538D094AEF')).toEqual({ algo: 'md5', hex: '41a469f5c0ed0619a1c3ff538d094aef', from: 'hex' });
    expect(parseToken('16b3fcd989f62e79391e47fce49e7174b70b1028')).toMatchObject({ algo: 'sha1' });
    expect(parseToken(SHA256)).toMatchObject({ algo: 'sha256' });
    expect(parseToken('a'.repeat(96))).toMatchObject({ algo: 'sha384' });
    expect(parseToken('b'.repeat(128))).toMatchObject({ algo: 'sha512' });
  });
  it('decodes base64 and SRI', () => {
    expect(parseToken('85MzbJ5s3CMH3TO9d1glICpo9gej440q5ywTUAwuCfk=')).toEqual({ algo: 'sha256', hex: SHA256, from: 'base64' });
    expect(parseToken('85MzbJ5s3CMH3TO9d1glICpo9gej440q5ywTUAwuCfk')).toMatchObject({ algo: 'sha256', hex: SHA256 });
    expect(parseExpected('sha384-MOeuKXEcy894zBXn1DVXtJjRvAlQmwlx1MemDqrEeDzsHCIgx/CFlGRnHRCpFAah')).toMatchObject({ algo: 'sha384', from: 'base64' });
  });
  it('reads GNU, BSD, prefixed and split formats', () => {
    expect(parseExpected(`${SHA256}  hello.txt`)).toMatchObject({ algo: 'sha256', hex: SHA256 });
    expect(parseExpected(`SHA256 (hello.txt) = ${SHA256}`)).toMatchObject({ algo: 'sha256' });
    expect(parseExpected(`sha256:${SHA256}`)).toMatchObject({ algo: 'sha256' });
    expect(parseExpected('39 4b 3c 68')).toEqual({ algo: 'crc32', hex: '394b3c68', from: 'hex' });
    expect(parseExpected('39:4b:3c:68')).toEqual({ algo: 'crc32', hex: '394b3c68', from: 'hex' });
  });
  it('picks the line that names the file', () => {
    const list = `${'c'.repeat(64)}  other.zip\n${SHA256} *hello.txt\n`;
    expect(parseExpected(list, undefined, 'hello.txt')).toMatchObject({ hex: SHA256 });
    expect(parseExpected(list, undefined, 'nope.bin')).toEqual({ error: 'The pasted list has 2 lines but none names nope.bin. Paste just the hash for this file.' });
  });
  it('explains bad input', () => {
    expect(parseToken('abc123')).toEqual({ error: 'A hash with 6 hex characters does not match any supported algorithm: MD5 (32), SHA-1 (40), SHA-256 (64), SHA-384 (96), SHA-512 (128), CRC32 (8). Check that you copied all of it.' });
    expect(parseToken('not a hash!')).toEqual({ error: 'That does not look like a hash. Paste the hex or base64 checksum published with the file.' });
    expect(parseToken(SHA256, 'md5')).toEqual({ error: 'A MD5 hash has 32 hex characters, but this one has 64. Check that you copied all of it, or pick another algorithm.' });
    expect(parseExpected('   ')).toBe(null);
  });
  it('compares', () => {
    expect(sameHash('ABC', 'abc')).toBe(true);
    expect(firstDiff('abcd', 'abXd')).toBe(2);
    expect(firstDiff('abcd', 'ABCD')).toBe(-1);
  });
});
