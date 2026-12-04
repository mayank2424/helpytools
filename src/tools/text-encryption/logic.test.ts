import { describe, it, expect } from 'vitest';
import { pbkdf2Sync, createCipheriv, createDecipheriv } from 'node:crypto';
import {
  encryptText, decryptText, inspectText, encryptBytes, decryptBytes, fromBase64, toBase64, PBKDF2_DEFAULT, ARGON2_DEFAULT,
  WRONG_PASS_MSG, safeName, sealedSize, FILE_HEADER, type KdfParams,
} from './fnenc';

const fixed = (fill: number) => (n: number) => new Uint8Array(n).fill(fill);
const FAST: KdfParams = { kdf: 1, p1: 10_000, p2: 0, p3: 0 };

describe('fnenc text format', () => {
  it('matches an independent Node implementation byte for byte', async () => {
    const b64 = await encryptText('attack at dawn', 'correct horse', FAST, fixed(7));
    const bytes = Buffer.from(b64, 'base64');
    expect(bytes.subarray(0, 4).toString('latin1')).toBe('FNEC');
    expect([...bytes.subarray(4, 16)]).toEqual([1, 1, 1, 0, 0, 0x27, 0x10, 0, 0, 0, 0, 0]);
    const salt = Buffer.alloc(16, 7); const iv = Buffer.alloc(12, 7);
    const key = pbkdf2Sync('correct horse', salt, 10_000, 32, 'sha256');
    const c = createCipheriv('aes-256-gcm', key, iv);
    c.setAAD(bytes.subarray(0, 32));
    const ct = Buffer.concat([c.update('attack at dawn', 'utf8'), c.final(), c.getAuthTag()]);
    expect(bytes.subarray(44).toString('hex')).toBe(ct.toString('hex'));
    // And Node can decrypt what we made.
    const d = createDecipheriv('aes-256-gcm', key, iv);
    d.setAAD(bytes.subarray(0, 32)); d.setAuthTag(bytes.subarray(bytes.length - 16));
    expect(Buffer.concat([d.update(bytes.subarray(44, bytes.length - 16)), d.final()]).toString('utf8')).toBe('attack at dawn');
  });

  it('round trips with the default PBKDF2 and with Argon2id, including Unicode', async () => {
    const msg = 'Café, 東京, emoji free, line\nbreaks';
    const a = await encryptText(msg, 'pässphrase', PBKDF2_DEFAULT);
    expect(a.startsWith('Rk5FQw')).toBe(true);
    expect(inspectText(a)).toEqual(PBKDF2_DEFAULT);
    expect((await decryptText(a, 'pässphrase')).text).toBe(msg);
    // NFC normalisation: decomposed a + combining diaeresis is the same passphrase.
    expect((await decryptText(a, 'pa\u0308ssphrase')).text).toBe(msg);
    const b = await encryptText(msg, 'pw', ARGON2_DEFAULT);
    expect(inspectText(b)).toEqual(ARGON2_DEFAULT);
    expect((await decryptText(b, 'pw')).text).toBe(msg);
  }, 30_000);

  it('random salt and IV make every output different', async () => {
    const a = await encryptText('same', 'pw', FAST);
    const b = await encryptText('same', 'pw', FAST);
    expect(a).not.toBe(b);
  });

  it('wrong passphrase, tampering and garbage give clear errors', async () => {
    const a = await encryptText('secret', 'right', FAST);
    await expect(decryptText(a, 'wrong')).rejects.toThrow(WRONG_PASS_MSG);
    const bytes = fromBase64(a); bytes[bytes.length - 1] ^= 1;
    await expect(decryptText(toBase64(bytes), 'right')).rejects.toThrow(WRONG_PASS_MSG);
    const hdr = fromBase64(a); hdr[10] ^= 1; // change the iteration count: header is authenticated
    await expect(decryptText(toBase64(hdr), 'right')).rejects.toThrow(WRONG_PASS_MSG);
    await expect(decryptText('hello, world!', 'x')).rejects.toThrow('This is not valid base64');
    await expect(decryptText('aGVsbG8gd29ybGQgdGhpcyBpcyBub3QgZm5lbmMgZGF0YSBhdCBhbGwgb2sgdGhlbg==', 'x')).rejects.toThrow('This is not HelpyTools encrypted data');
    const huge = fromBase64(a); new DataView(huge.buffer).setUint32(7, 4_000_000_000); // hostile iteration count
    await expect(decryptText(toBase64(huge), 'right')).rejects.toThrow('outside the range');
  });

  it('accepts URL-safe base64 and line breaks', async () => {
    const a = await encryptText('wrap me', 'pw', FAST);
    const urlish = a.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect((await decryptText(urlish.match(/.{1,20}/g)!.join('\n'), 'pw')).text).toBe('wrap me');
  });
});

describe('fnenc file format', () => {
  it('round trips across chunk boundaries and keeps the name', async () => {
    const data = new Uint8Array(5000).map((_, i) => (i * 31) & 255);
    const enc = await encryptBytes(data, { name: 'report.pdf', type: 'application/pdf' }, 'pw', FAST, 1024);
    const r = await decryptBytes(enc, 'pw');
    expect(r.meta).toEqual({ name: 'report.pdf', type: 'application/pdf', size: 5000 });
    expect(Buffer.from(r.data).equals(Buffer.from(data))).toBe(true);
    const metaLen = new DataView(enc.buffer).getUint32(FILE_HEADER);
    expect(enc.length).toBe(sealedSize(5000, 1024, metaLen));
    expect(enc.length).toBe(44 + 4 + metaLen + 5000 + 5 * 16);
  });

  it('empty files work, wrong passphrase and truncation fail clearly', async () => {
    const e = await encryptBytes(new Uint8Array(0), { name: 'empty.txt', type: 'text/plain' }, 'pw', FAST, 1024);
    expect((await decryptBytes(e, 'pw')).data.length).toBe(0);
    const enc = await encryptBytes(new Uint8Array(3000).fill(9), { name: 'a.bin', type: '' }, 'pw', FAST, 1024);
    await expect(decryptBytes(enc, 'nope')).rejects.toThrow(WRONG_PASS_MSG);
    await expect(decryptBytes(enc.subarray(0, enc.length - 1040), 'pw')).rejects.toThrow('incomplete');
    const swapped = enc.slice();
    // Swap the first two sealed chunks: the counter in each IV makes this fail.
    const start = FILE_HEADER + 4 + new DataView(enc.buffer).getUint32(FILE_HEADER);
    swapped.set(enc.subarray(start + 1040, start + 2080), start); swapped.set(enc.subarray(start, start + 1040), start + 1040);
    await expect(decryptBytes(swapped, 'pw')).rejects.toThrow(WRONG_PASS_MSG);
  });

  it('text and file formats are not mixed up', async () => {
    const enc = await encryptBytes(new Uint8Array(10), { name: 'x', type: '' }, 'pw', FAST);
    await expect(decryptText(toBase64(enc), 'pw')).rejects.toThrow('This is an encrypted file');
  });

  it('cleans names from the header', () => {
    expect(safeName('../../etc/passwd')).toBe('passwd');
    expect(safeName('C:\\Users\\me\\photo.jpg')).toBe('photo.jpg');
    expect(safeName('..')).toBe('decrypted');
    expect(safeName('a\u0000b.txt')).toBe('ab.txt');
  });
});
