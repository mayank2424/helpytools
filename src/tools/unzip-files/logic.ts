/** Read a zip's central directory: names, sizes, dates, encryption. No DOM. Spec: PKWARE APPNOTE.TXT. */

export interface ZipEntry {
  name: string;
  size: number;
  compressedSize: number;
  method: number;
  encrypted: boolean;
  dir: boolean;
  modified: Date | null;
}

export class ZipError extends Error {}

const METHODS: Record<number, string> = { 0: 'stored', 8: 'deflate', 9: 'Deflate64', 12: 'bzip2', 14: 'LZMA', 93: 'Zstandard', 95: 'XZ', 99: 'AES' };
export const methodName = (m: number) => METHODS[m] || `method ${m}`;
/** Methods fflate can decompress. */
export const supportedMethod = (m: number) => m === 0 || m === 8;

function dosDate(time: number, date: number): Date | null {
  if (!date) return null;
  const d = new Date(1980 + (date >> 9), ((date >> 5) & 15) - 1, date & 31, time >> 11, (time >> 5) & 63, (time & 31) * 2);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function listZip(buf: Uint8Array): ZipEntry[] {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new ZipError('not a zip');
  let count = dv.getUint16(eocd + 10, true);
  let cdOffset = dv.getUint32(eocd + 16, true);
  if (count === 0xffff || cdOffset === 0xffffffff) {
    const loc = eocd - 20;
    if (loc >= 0 && dv.getUint32(loc, true) === 0x07064b50) {
      const z64 = Number(dv.getBigUint64(loc + 8, true));
      if (z64 + 56 <= buf.length && dv.getUint32(z64, true) === 0x06064b50) {
        count = Number(dv.getBigUint64(z64 + 32, true));
        cdOffset = Number(dv.getBigUint64(z64 + 48, true));
      }
    }
  }
  const utf8 = new TextDecoder('utf-8');
  const entries: ZipEntry[] = [];
  let p = cdOffset;
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || dv.getUint32(p, true) !== 0x02014b50) throw new ZipError('damaged');
    const flags = dv.getUint16(p + 8, true);
    let method = dv.getUint16(p + 10, true);
    const time = dv.getUint16(p + 12, true);
    const date = dv.getUint16(p + 14, true);
    let compressedSize = dv.getUint32(p + 20, true);
    let size = dv.getUint32(p + 24, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const name = utf8.decode(buf.subarray(p + 46, p + 46 + nameLen));
    // Zip64 sizes live in extra field 0x0001; AES encryption in 0x9901 (real method stored there).
    let e = p + 46 + nameLen;
    const end = e + extraLen;
    while (e + 4 <= end) {
      const id = dv.getUint16(e, true); const len = dv.getUint16(e + 2, true);
      if (id === 0x0001) {
        let q = e + 4;
        if (size === 0xffffffff && q + 8 <= e + 4 + len) { size = Number(dv.getBigUint64(q, true)); q += 8; }
        if (compressedSize === 0xffffffff && q + 8 <= e + 4 + len) { compressedSize = Number(dv.getBigUint64(q, true)); }
      }
      if (id === 0x9901 && len >= 7) method = 99;
      e += 4 + len;
    }
    entries.push({ name, size, compressedSize, method, encrypted: !!(flags & 1), dir: name.endsWith('/'), modified: dosDate(time, date) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/** "docs/nested/deep.txt" -> "deep.txt". */
export const baseOf = (path: string) => path.replace(/\/+$/, '').split('/').pop() || path;
/** "docs/nested/deep.txt" -> "docs/nested/". */
export const dirOf = (path: string) => { const i = path.replace(/\/+$/, '').lastIndexOf('/'); return i >= 0 ? path.slice(0, i + 1) : ''; };
/** Paths inside a zip can try to escape with ".." or start with "/": keep them safe. */
export const safePath = (path: string) => path.replace(/\\/g, '/').split('/').filter((s) => s && s !== '.' && s !== '..').join('/');
