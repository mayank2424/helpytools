/**
 * The HelpyTools encryption format, version 1. Shared by text-encryption and file-encryption (no DOM, works in workers).
 *
 * Common header (32 bytes):
 *   0  4  magic "FNEC" (46 4E 45 43)
 *   4  1  format version (1)
 *   5  1  kind: 1 = text, 2 = file
 *   6  1  key derivation: 1 = PBKDF2-HMAC-SHA-256, 2 = Argon2id
 *   7  4  p1, big endian: PBKDF2 iterations, or Argon2id memory in KiB
 *  11  4  p2, big endian: 0 for PBKDF2, or Argon2id passes (time cost)
 *  15  1  p3: 0 for PBKDF2, or Argon2id parallelism (lanes)
 *  16 16  random salt
 *
 * Text (kind 1): header, then a 12 byte random IV, then AES-256-GCM ciphertext with its 16 byte tag.
 * The 32 byte header is the additional authenticated data, so changing any parameter makes decryption fail.
 *
 * File (kind 2): header, then
 *  32  4  plaintext chunk size in bytes, big endian
 *  36  8  random nonce prefix
 * (44 bytes in all, used as additional authenticated data for every segment), then
 *   a 4 byte big endian length L and L bytes: the sealed metadata (JSON with name, type and size), nonce counter 0,
 *   then the sealed chunks, chunk i using nonce counter i + 1. Each sealed chunk is its plaintext plus a 16 byte tag.
 * The 12 byte IV of each segment is the 8 byte prefix followed by the 4 byte big endian counter, so no IV repeats
 * under one key, chunks cannot be reordered, and the size in the metadata catches truncation.
 */

export const MAGIC = [0x46, 0x4e, 0x45, 0x43];
export const VERSION = 1;
export const KIND_TEXT = 1;
export const KIND_FILE = 2;
export const KDF_PBKDF2 = 1;
export const KDF_ARGON2ID = 2;
export const BASE_HEADER = 32;
export const FILE_HEADER = 44;
export const TAG = 16;
export const IV_LEN = 12;

export interface KdfParams { kdf: 1 | 2; p1: number; p2: number; p3: number }
/** PBKDF2-HMAC-SHA-256, 600,000 iterations (the OWASP Password Storage Cheat Sheet figure for this hash). */
export const PBKDF2_DEFAULT: KdfParams = { kdf: KDF_PBKDF2, p1: 600_000, p2: 0, p3: 0 };
/** Argon2id with 64 MiB of memory, 3 passes, 1 lane. */
export const ARGON2_DEFAULT: KdfParams = { kdf: KDF_ARGON2ID, p1: 65_536, p2: 3, p3: 1 };

export class FnencError extends Error {
  constructor(public code: 'NOT_FNENC' | 'VERSION' | 'KIND' | 'PARAMS' | 'WRONG_PASS' | 'TRUNCATED' | 'BAD_BASE64', message: string) {
    super(message); this.name = 'FnencError';
  }
}

export const WRONG_PASS_MSG = 'Wrong passphrase, or the data was changed after it was encrypted.';

export function kdfLabel(p: KdfParams): string {
  return p.kdf === KDF_PBKDF2
    ? `PBKDF2-HMAC-SHA-256, ${p.p1.toLocaleString('en-US')} iterations`
    : `Argon2id, ${Math.round(p.p1 / 1024)} MiB memory, ${p.p2} passes, ${p.p3} ${p.p3 === 1 ? 'lane' : 'lanes'}`;
}

function u32(view: DataView, at: number) { return view.getUint32(at, false); }

export function writeBaseHeader(kind: number, p: KdfParams, salt: Uint8Array): Uint8Array {
  const out = new Uint8Array(BASE_HEADER);
  const v = new DataView(out.buffer);
  out.set(MAGIC, 0); out[4] = VERSION; out[5] = kind; out[6] = p.kdf;
  v.setUint32(7, p.p1, false); v.setUint32(11, p.p2, false); out[15] = p.p3;
  out.set(salt, 16);
  return out;
}

export function isFnenc(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && MAGIC.every((b, i) => bytes[i] === b);
}

/** Reject parameters a hostile file could use to freeze the page or that are too weak to have come from us. */
export function checkParams(p: KdfParams): void {
  const ok = p.kdf === KDF_PBKDF2
    ? p.p1 >= 10_000 && p.p1 <= 10_000_000 && p.p2 === 0 && p.p3 === 0
    : p.kdf === KDF_ARGON2ID && p.p1 >= 8 * 1024 && p.p1 <= 1024 * 1024 && p.p2 >= 1 && p.p2 <= 20 && p.p3 >= 1 && p.p3 <= 16;
  if (!ok) throw new FnencError('PARAMS', 'The key settings in this header are outside the range HelpyTools accepts, so it was not decrypted.');
}

export function readBaseHeader(bytes: Uint8Array, kind: number): { params: KdfParams; salt: Uint8Array } {
  if (bytes.length < BASE_HEADER || !isFnenc(bytes)) throw new FnencError('NOT_FNENC', 'This is not HelpyTools encrypted data. It should start with the FNEC header.');
  if (bytes[4] !== VERSION) throw new FnencError('VERSION', `This was made with format version ${bytes[4]}, and this page reads version ${VERSION}.`);
  if (bytes[5] !== kind) {
    throw new FnencError('KIND', bytes[5] === KIND_FILE
      ? 'This is an encrypted file, not encrypted text. Open it in the file encryption tool.'
      : 'This is encrypted text, not an encrypted file. Paste it into the text encryption tool.');
  }
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kdf = bytes[6];
  if (kdf !== KDF_PBKDF2 && kdf !== KDF_ARGON2ID) throw new FnencError('PARAMS', 'This header names a key derivation this page does not know.');
  const params: KdfParams = { kdf, p1: u32(v, 7), p2: u32(v, 11), p3: bytes[15] };
  checkParams(params);
  return { params, salt: bytes.slice(16, 32) };
}

const enc = new TextEncoder();
/** The passphrase as UTF-8 after Unicode NFC normalisation, so the same characters typed on any system give the same key. */
export const passBytes = (pass: string) => enc.encode(pass.normalize('NFC'));

/** Derive the 256 bit AES-GCM key. Argon2id comes from hash-wasm (loaded on demand); PBKDF2 from WebCrypto. */
export async function deriveKey(pass: string, p: KdfParams, salt: Uint8Array): Promise<CryptoKey> {
  const pw = passBytes(pass);
  let raw: Uint8Array;
  if (p.kdf === KDF_PBKDF2) {
    const base = await crypto.subtle.importKey('raw', pw as BufferSource, 'PBKDF2', false, ['deriveBits']);
    raw = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: p.p1 }, base, 256));
  } else {
    const { argon2id } = await import('hash-wasm');
    raw = await argon2id({ password: pw, salt, memorySize: p.p1, iterations: p.p2, parallelism: p.p3, hashLength: 32, outputType: 'binary' });
  }
  return crypto.subtle.importKey('raw', raw as BufferSource, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export async function seal(key: CryptoKey, iv: Uint8Array, aad: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource, tagLength: 128 }, key, data as BufferSource));
}

export async function open(key: CryptoKey, iv: Uint8Array, aad: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource, tagLength: 128 }, key, data as BufferSource));
  } catch {
    throw new FnencError('WRONG_PASS', WRONG_PASS_MSG);
  }
}

/* Base64 helpers (standard alphabet with padding out; standard or URL-safe, with or without padding, in). */
export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromBase64(text: string): Uint8Array {
  let t = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(t) || t.replace(/=+$/, '').length % 4 === 1) throw new FnencError('BAD_BASE64', 'This is not valid base64. Paste the whole encrypted text, starting with Rk5FQw.');
  t = t.replace(/=+$/, '');
  t += '='.repeat((4 - (t.length % 4)) % 4);
  const bin = atob(t);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* Text format. */

export async function encryptText(plain: string, pass: string, p: KdfParams = PBKDF2_DEFAULT, rnd = randomBytes): Promise<string> {
  if (!pass) throw new Error('Enter a passphrase.');
  const salt = rnd(16);
  const iv = rnd(IV_LEN);
  const header = writeBaseHeader(KIND_TEXT, p, salt);
  const key = await deriveKey(pass, p, salt);
  const ct = await seal(key, iv, header, enc.encode(plain));
  const out = new Uint8Array(BASE_HEADER + IV_LEN + ct.length);
  out.set(header, 0); out.set(iv, BASE_HEADER); out.set(ct, BASE_HEADER + IV_LEN);
  return toBase64(out);
}

export function inspectText(b64: string): KdfParams {
  return readBaseHeader(fromBase64(b64), KIND_TEXT).params;
}

export async function decryptText(b64: string, pass: string): Promise<{ text: string; params: KdfParams }> {
  const bytes = fromBase64(b64);
  const { params, salt } = readBaseHeader(bytes, KIND_TEXT);
  if (bytes.length < BASE_HEADER + IV_LEN + TAG) throw new FnencError('TRUNCATED', 'This encrypted text is cut short. Paste all of it.');
  const key = await deriveKey(pass, params, salt);
  const plain = await open(key, bytes.subarray(BASE_HEADER, BASE_HEADER + IV_LEN), bytes.subarray(0, BASE_HEADER), bytes.subarray(BASE_HEADER + IV_LEN));
  return { text: new TextDecoder().decode(plain), params };
}

/* File format helpers (the streaming loops live in file-encryption/worker.ts). */

export const CHUNK = 1024 * 1024;

export function writeFileHeader(p: KdfParams, salt: Uint8Array, chunk: number, prefix: Uint8Array): Uint8Array {
  const out = new Uint8Array(FILE_HEADER);
  out.set(writeBaseHeader(KIND_FILE, p, salt), 0);
  new DataView(out.buffer).setUint32(32, chunk, false);
  out.set(prefix, 36);
  return out;
}

export function readFileHeader(bytes: Uint8Array): { params: KdfParams; salt: Uint8Array; chunk: number; prefix: Uint8Array } {
  const { params, salt } = readBaseHeader(bytes, KIND_FILE);
  if (bytes.length < FILE_HEADER + 4) throw new FnencError('TRUNCATED', 'This .fnenc file is cut short.');
  const chunk = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(32, false);
  if (chunk < 1024 || chunk > 64 * 1024 * 1024) throw new FnencError('PARAMS', 'The chunk size in this header is outside the range HelpyTools accepts.');
  return { params, salt, chunk, prefix: bytes.slice(36, 44) };
}

export function segmentIv(prefix: Uint8Array, counter: number): Uint8Array {
  const iv = new Uint8Array(IV_LEN);
  iv.set(prefix, 0);
  new DataView(iv.buffer).setUint32(8, counter, false);
  return iv;
}

export interface FileMeta { name: string; type: string; size: number }

/** Total .fnenc size for a plaintext size, given the sealed metadata length. */
export function sealedSize(plainSize: number, chunk: number, metaLen: number): number {
  const chunks = Math.ceil(plainSize / chunk);
  return FILE_HEADER + 4 + metaLen + plainSize + chunks * TAG;
}

/** In-memory file encryption (the worker streams the same layout). Used by tests and small inputs. */
export async function encryptBytes(data: Uint8Array, meta: Omit<FileMeta, 'size'>, pass: string, p: KdfParams = PBKDF2_DEFAULT, chunk = CHUNK, rnd = randomBytes): Promise<Uint8Array> {
  const salt = rnd(16); const prefix = rnd(8);
  const header = writeFileHeader(p, salt, chunk, prefix);
  const key = await deriveKey(pass, p, salt);
  const parts: Uint8Array[] = [header];
  const m = await seal(key, segmentIv(prefix, 0), header, enc.encode(JSON.stringify({ ...meta, size: data.length })));
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, m.length, false);
  parts.push(len, m);
  for (let i = 0, n = 1; i < data.length; i += chunk, n++) parts.push(await seal(key, segmentIv(prefix, n), header, data.subarray(i, i + chunk)));
  const out = new Uint8Array(parts.reduce((a, b) => a + b.length, 0));
  let o = 0; for (const x of parts) { out.set(x, o); o += x.length; }
  return out;
}

export async function decryptBytes(bytes: Uint8Array, pass: string): Promise<{ data: Uint8Array; meta: FileMeta }> {
  const { params, salt, chunk, prefix } = readFileHeader(bytes);
  const header = bytes.subarray(0, FILE_HEADER);
  const metaLen = new DataView(bytes.buffer, bytes.byteOffset).getUint32(FILE_HEADER, false);
  if (metaLen > 65_536 || bytes.length < FILE_HEADER + 4 + metaLen) throw new FnencError('TRUNCATED', 'This .fnenc file is cut short.');
  const key = await deriveKey(pass, params, salt);
  const meta = parseMeta(await open(key, segmentIv(prefix, 0), header, bytes.subarray(FILE_HEADER + 4, FILE_HEADER + 4 + metaLen)));
  if (bytes.length !== sealedSize(meta.size, chunk, metaLen)) throw new FnencError('TRUNCATED', 'This .fnenc file is incomplete or has extra bytes, so it cannot be trusted.');
  const out = new Uint8Array(meta.size);
  let at = FILE_HEADER + 4 + metaLen;
  for (let i = 0, n = 1; i < meta.size; i += chunk, n++) {
    const len = Math.min(chunk, meta.size - i) + TAG;
    out.set(await open(key, segmentIv(prefix, n), header, bytes.subarray(at, at + len)), i);
    at += len;
  }
  return { data: out, meta };
}

export function parseMeta(b: Uint8Array): FileMeta {
  let m: unknown;
  try { m = JSON.parse(new TextDecoder().decode(b)); } catch { m = null; }
  const o = m as Partial<FileMeta> | null;
  if (!o || typeof o.name !== 'string' || typeof o.size !== 'number' || !Number.isSafeInteger(o.size) || o.size < 0) {
    throw new FnencError('PARAMS', 'The file details inside this .fnenc file are damaged.');
  }
  return { name: safeName(o.name), type: typeof o.type === 'string' ? o.type : '', size: o.size };
}

/** Keep only the last path part and drop control characters, so a crafted name cannot point elsewhere. */
export function safeName(name: string): string {
  // eslint-disable-next-line no-control-regex
  const n = (name.split(/[\\/]/).pop() || '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return n && n !== '.' && n !== '..' ? n.slice(0, 200) : 'decrypted';
}
