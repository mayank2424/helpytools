/** Base64 encode and decode on bytes, standard (RFC 4648 section 4) and URL-safe (section 5). */

const STD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const URLSAFE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export interface EncodeOptions { urlSafe?: boolean; wrap?: boolean }

export function encodeBytes(bytes: Uint8Array, opts: EncodeOptions = {}): string {
  const A = opts.urlSafe ? URLSAFE : STD;
  const parts: string[] = [];
  const CH = 3 * 4096;
  for (let s = 0; s < bytes.length; s += CH) {
    const end = Math.min(bytes.length, s + CH);
    let out = '';
    let i = s;
    for (; i + 2 < end; i += 3) {
      const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      out += A[n >> 18] + A[(n >> 12) & 63] + A[(n >> 6) & 63] + A[n & 63];
    }
    const rest = end - i;
    if (rest === 1) {
      const n = bytes[i] << 16;
      out += A[n >> 18] + A[(n >> 12) & 63] + (opts.urlSafe ? '' : '==');
    } else if (rest === 2) {
      const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
      out += A[n >> 18] + A[(n >> 12) & 63] + A[(n >> 6) & 63] + (opts.urlSafe ? '' : '=');
    }
    parts.push(out);
  }
  const all = parts.join('');
  return opts.wrap ? (all.match(/.{1,76}/g) || []).join('\n') : all;
}

export class Base64Error extends Error {}

const REV = (() => {
  const r = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) r[STD.charCodeAt(i)] = i;
  r['-'.charCodeAt(0)] = 62; r['_'.charCodeAt(0)] = 63;
  return r;
})();

/** Decode standard or URL-safe Base64. Whitespace is ignored and padding is optional. */
export function decodeToBytes(input: string): Uint8Array {
  let s = input.replace(/[\s]+/g, '');
  const pad = s.match(/=+$/);
  if (pad) {
    if (pad[0].length > 2) throw new Base64Error('Base64 has at most two = signs of padding at the end.');
    s = s.slice(0, -pad[0].length);
  }
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 128 || REV[c] < 0) {
      const ch = s[i];
      if (ch === '=') throw new Base64Error('An = sign can only appear at the end, as padding.');
      throw new Base64Error(`The character '${ch}' at position ${i + 1} is not valid Base64. Base64 uses A to Z, a to z, 0 to 9, + and / (or - and _ when URL-safe).`);
    }
  }
  if (s.length % 4 === 1) throw new Base64Error('This Base64 is the wrong length: one character too many or too few, so it was probably cut off or pasted incompletely.');
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let o = 0, i = 0;
  for (; i + 3 < s.length; i += 4) {
    const n = (REV[s.charCodeAt(i)] << 18) | (REV[s.charCodeAt(i + 1)] << 12) | (REV[s.charCodeAt(i + 2)] << 6) | REV[s.charCodeAt(i + 3)];
    out[o++] = n >> 16; out[o++] = (n >> 8) & 255; out[o++] = n & 255;
  }
  const rest = s.length - i;
  if (rest === 2) {
    const n = (REV[s.charCodeAt(i)] << 18) | (REV[s.charCodeAt(i + 1)] << 12);
    out[o++] = n >> 16;
  } else if (rest === 3) {
    const n = (REV[s.charCodeAt(i)] << 18) | (REV[s.charCodeAt(i + 1)] << 12) | (REV[s.charCodeAt(i + 2)] << 6);
    out[o++] = n >> 16; out[o++] = (n >> 8) & 255;
  }
  return out.subarray(0, o);
}

export const encodeText = (text: string, opts: EncodeOptions = {}) => encodeBytes(new TextEncoder().encode(text), opts);

/** UTF-8 text, or null when the bytes are not readable text (invalid UTF-8 or control bytes). */
export function bytesToText(bytes: Uint8Array): string | null {
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return null; }
  // Control characters other than tab, line feed and carriage return suggest binary data.
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text)) return null;
  return text;
}

/** Split a data: URL into its mime type and Base64 payload. */
export function parseDataUrl(s: string): { mime: string; data: string } | null {
  const m = /^\s*data:([^;,]*)((?:;[^;,]*)*?);base64,(.*)$/is.exec(s);
  return m ? { mime: m[1] || 'application/octet-stream', data: m[3] } : null;
}

const SIGS: { mime: string; ext: string; test: (b: Uint8Array) => boolean }[] = [
  { mime: 'image/png', ext: 'png', test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { mime: 'image/jpeg', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/gif', ext: 'gif', test: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 },
  { mime: 'image/webp', ext: 'webp', test: (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP' },
  { mime: 'application/pdf', ext: 'pdf', test: (b) => ascii(b, 0, 5) === '%PDF-' },
  { mime: 'application/zip', ext: 'zip', test: (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04 },
  { mime: 'application/gzip', ext: 'gz', test: (b) => b[0] === 0x1f && b[1] === 0x8b },
  { mime: 'audio/mpeg', ext: 'mp3', test: (b) => ascii(b, 0, 3) === 'ID3' },
  { mime: 'video/mp4', ext: 'mp4', test: (b) => ascii(b, 4, 4) === 'ftyp' },
  { mime: 'image/svg+xml', ext: 'svg', test: (b) => /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(ascii(b, 0, 200)) },
];
function ascii(b: Uint8Array, at: number, n: number) { return String.fromCharCode(...b.subarray(at, at + n)); }

const MIME_EXT: Record<string, string> = Object.fromEntries(SIGS.map((s) => [s.mime, s.ext]));

/** Guess a file type from its first bytes (or a mime from a data: URL). */
export function sniff(bytes: Uint8Array, mimeHint?: string): { mime: string; ext: string } {
  if (mimeHint && MIME_EXT[mimeHint]) return { mime: mimeHint, ext: MIME_EXT[mimeHint] };
  const hit = SIGS.find((s) => bytes.length >= 4 && s.test(bytes));
  if (hit) return { mime: hit.mime, ext: hit.ext };
  if (mimeHint === 'text/plain') return { mime: 'text/plain', ext: 'txt' };
  return { mime: 'application/octet-stream', ext: 'bin' };
}
