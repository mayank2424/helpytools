import { describe, it, expect } from 'vitest';
import { isFnencHead, modeFor, encryptedName } from './logic';
import { encryptBytes, decryptBytes, WRONG_PASS_MSG, CHUNK, FILE_HEADER, TAG, sealedSize, type KdfParams } from '../text-encryption/fnenc';

const FAST: KdfParams = { kdf: 1, p1: 10_000, p2: 0, p3: 0 };

describe('file encryption', () => {
  it('detects .fnenc files and picks the mode', () => {
    expect(isFnencHead(new Uint8Array([0x46, 0x4e, 0x45, 0x43, 1]))).toBe(true);
    expect(isFnencHead(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBe(false);
    expect(isFnencHead(new Uint8Array([0x46]))).toBe(false);
    expect(modeFor([])).toBe(null);
    expect(modeFor([true, true])).toBe('decrypt');
    expect(modeFor([false])).toBe('encrypt');
    expect(modeFor([true, false])).toBe('mixed');
    expect(encryptedName('photo.jpg')).toBe('photo.jpg.fnenc');
  });

  it('round trips a file larger than one 1 MiB chunk with the real chunk size', async () => {
    const data = new Uint8Array(CHUNK * 2 + 123).map((_, i) => (i * 7 + 3) & 255);
    const enc = await encryptBytes(data, { name: 'big.bin', type: 'application/octet-stream' }, 'correct horse battery', FAST);
    expect(isFnencHead(enc)).toBe(true);
    expect([enc[4], enc[5]]).toEqual([1, 2]); // version 1, kind file
    expect(new DataView(enc.buffer).getUint32(32)).toBe(CHUNK);
    const metaLen = new DataView(enc.buffer).getUint32(FILE_HEADER);
    expect(enc.length).toBe(sealedSize(data.length, CHUNK, metaLen));
    expect(enc.length).toBe(FILE_HEADER + 4 + metaLen + data.length + 3 * TAG);
    const r = await decryptBytes(enc, 'correct horse battery');
    expect(r.meta).toEqual({ name: 'big.bin', type: 'application/octet-stream', size: data.length });
    expect(Buffer.from(r.data).equals(Buffer.from(data))).toBe(true);
    await expect(decryptBytes(enc, 'wrong horse')).rejects.toThrow(WRONG_PASS_MSG);
  }, 30_000);
});
