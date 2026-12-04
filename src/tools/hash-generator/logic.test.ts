import { describe, it, expect } from 'vitest';
import { hashText, hashBlobs, CHUNK } from './logic';
import { checksumText, hashesText } from './algos';

const ALL = ['md5', 'sha1', 'sha256', 'sha384', 'sha512', 'crc32'] as const;

describe('hash generator', () => {
  it('matches known vectors for "abc"', async () => {
    const h = await hashText('abc', [...ALL]);
    expect(h.md5).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(h.sha1).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(h.sha256).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(h.sha384).toBe('cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7');
    expect(h.sha512).toBe('ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f');
    expect(h.crc32).toBe('352441c2');
  });
  it('empty string and UTF-8', async () => {
    const e = await hashText('', ['md5', 'sha256', 'crc32']);
    expect(e).toEqual({ md5: 'd41d8cd98f00b204e9800998ecf8427e', sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', crc32: '00000000' });
    expect((await hashText('café', ['md5'])).md5).toBe('07117fe4a1ebd544965dc19573183da2');
  });
  it('streams blobs across chunk boundaries with progress', async () => {
    const big = new Uint8Array(CHUNK + 10).fill(97);
    const seen: number[] = [];
    const [r] = await hashBlobs([{ name: 'a.bin', blob: new Blob([big]) }], ['sha256'], (p) => seen.push(p));
    const whole = await hashText('a'.repeat(CHUNK + 10), ['sha256']);
    expect(r.hashes.sha256).toBe(whole.sha256);
    expect(r.size).toBe(CHUNK + 10);
    expect(seen[seen.length - 1]).toBe(1);
  });
  it('formats checksum files', () => {
    expect(checksumText([{ name: 'a.txt', size: 3, hashes: { md5: 'ab', sha256: 'cd' } }], ['md5', 'sha256'])).toBe('# MD5\nab  a.txt\n\n# SHA-256\ncd  a.txt\n');
    expect(hashesText({ md5: 'ab', crc32: 'ff' }, ['md5', 'crc32'], true)).toBe('MD5: AB\nCRC32: FF\n');
  });
});
