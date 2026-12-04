/**
 * Metadata surgery on image bytes without re-encoding: find, copy and strip EXIF, XMP, IPTC and text
 * from JPEG, PNG, WebP and HEIF/AVIF files. Pure, unit tested.
 */

const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, Math.min(b.length, at + n)));
const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

export interface StripResult { bytes: Uint8Array; removed: string[]; keptOrientation?: number }

// JPEG -------------------------------------------------------------------------------------------

export interface JpegSegment { marker: number; start: number; end: number; /** payload start (after length) */ data: number }

/** Walk JPEG markers up to and including EOI. Entropy-coded data is skipped correctly for progressive files. */
export function jpegSegments(b: Uint8Array): { segments: JpegSegment[]; eoi: number } {
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Not a JPEG file');
  const segments: JpegSegment[] = [];
  let i = 2;
  let eoi = b.length;
  while (i < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    let m = b[i + 1];
    while (m === 0xff) { i++; m = b[i + 1]; }
    if (m === undefined) break;
    if (m === 0xd9) { eoi = i + 2; segments.push({ marker: m, start: i, end: i + 2, data: i + 2 }); break; }
    if ((m >= 0xd0 && m <= 0xd7) || m === 0x01 || m === 0x00) { i += 2; continue; }
    if (i + 4 > b.length) break;
    const len = (b[i + 2] << 8) | b[i + 3];
    const end = i + 2 + len;
    segments.push({ marker: m, start: i, end, data: i + 4 });
    i = end;
    if (m === 0xda) {
      // Entropy-coded data: skip to the next real marker (not stuffing or a restart marker).
      while (i < b.length - 1 && !(b[i] === 0xff && b[i + 1] !== 0 && !(b[i + 1] >= 0xd0 && b[i + 1] <= 0xd7))) i++;
    }
  }
  return { segments, eoi };
}

function describeApp(b: Uint8Array, s: JpegSegment): { keep: boolean; label: string } {
  const id = ascii(b, s.data, 30);
  if (s.marker === 0xe0) return { keep: true, label: 'JFIF' };
  if (s.marker === 0xe1) {
    if (id.startsWith('Exif')) return { keep: false, label: 'EXIF (camera, date, GPS)' };
    if (id.startsWith('http://ns.adobe.com/xap/1.0/') || id.startsWith('http://ns.adobe.com/xmp/extension/')) return { keep: false, label: 'XMP' };
    return { keep: false, label: 'APP1 data' };
  }
  if (s.marker === 0xe2) {
    if (id.startsWith('ICC_PROFILE')) return { keep: true, label: 'ICC colour profile' };
    if (id.startsWith('MPF')) return { keep: false, label: 'Multi-picture data' };
    return { keep: false, label: 'APP2 data' };
  }
  if (s.marker === 0xed) return { keep: false, label: 'IPTC (Photoshop)' };
  if (s.marker === 0xee && id.startsWith('Adobe')) return { keep: true, label: 'Adobe colour transform' };
  if (s.marker === 0xfe) return { keep: false, label: 'Comment' };
  if (s.marker >= 0xe3 && s.marker <= 0xef) return { keep: false, label: `APP${s.marker - 0xe0} data` };
  return { keep: true, label: '' };
}

/** TIFF payload of the EXIF segment, or null. */
export function jpegExif(b: Uint8Array): Uint8Array | null {
  for (const s of jpegSegments(b).segments) {
    if (s.marker === 0xe1 && ascii(b, s.data, 6) === 'Exif\0\0') return b.slice(s.data + 6, s.end);
    if (s.marker === 0xda) break;
  }
  return null;
}

/** Wrap TIFF bytes as a JPEG APP1 segment. */
export function exifSegment(tiff: Uint8Array): Uint8Array {
  const len = tiff.length + 8;
  if (len > 0xffff) throw new Error('EXIF block is too large for a JPEG');
  return concat([new Uint8Array([0xff, 0xe1, len >> 8, len & 0xff, 0x45, 0x78, 0x69, 0x66, 0, 0]), tiff]);
}

/** Insert (or replace) EXIF in a JPEG, right after SOI and any JFIF segment. */
export function jpegWithExif(b: Uint8Array, tiff: Uint8Array): Uint8Array {
  const { segments, eoi } = jpegSegments(b);
  const keep: Uint8Array[] = [b.subarray(0, 2)];
  let inserted = false;
  for (const s of segments) {
    if (s.marker === 0xe1 && ascii(b, s.data, 6) === 'Exif\0\0') continue;
    if (!inserted && s.marker !== 0xe0) { keep.push(exifSegment(tiff)); inserted = true; }
    if (s.marker === 0xda) { keep.push(b.subarray(s.start, eoi)); break; }
    keep.push(b.subarray(s.start, s.end));
  }
  return concat(keep);
}

/** Remove EXIF, XMP, IPTC, comments and trailing data. Keeps JFIF, ICC and Adobe segments. Never re-encodes. */
export function stripJpeg(b: Uint8Array, keepOrientation = true): StripResult {
  const { segments, eoi } = jpegSegments(b);
  const removed: string[] = [];
  const exif = jpegExif(b);
  const orientation = exif ? tiffOrientation(exif) : 1;
  const addOrientation = keepOrientation && orientation !== 1;
  const parts: Uint8Array[] = [b.subarray(0, 2)];
  if (addOrientation && segments[0]?.marker !== 0xe0) parts.push(exifSegment(orientationTiff(orientation)));
  for (const s of segments) {
    if (s.marker === 0xda) { parts.push(b.subarray(s.start, eoi)); break; }
    const d = describeApp(b, s);
    if (d.keep) parts.push(b.subarray(s.start, s.end));
    else if (!removed.includes(d.label)) removed.push(d.label);
    if (addOrientation && s === segments[0] && s.marker === 0xe0) parts.push(exifSegment(orientationTiff(orientation)));
  }
  if (eoi < b.length - 2) removed.push('Data after the image');
  return { bytes: concat(parts), removed, keptOrientation: addOrientation ? orientation : undefined };
}

// TIFF (EXIF payload) ------------------------------------------------------------------------------

/** Orientation tag (0x0112) in IFD0 of a TIFF/EXIF block, or 1. */
export function tiffOrientation(t: Uint8Array): number {
  const at = findTiffTag(t, 0x0112);
  if (at < 0) return 1;
  const le = t[0] === 0x49;
  const v = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const o = v.getUint16(at + 8, le);
  return o >= 1 && o <= 8 ? o : 1;
}

function findTiffTag(t: Uint8Array, tag: number): number {
  if (t.length < 8) return -1;
  const le = t[0] === 0x49;
  if (!le && t[0] !== 0x4d) return -1;
  const v = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const ifd = v.getUint32(4, le);
  if (ifd + 2 > t.length) return -1;
  const n = v.getUint16(ifd, le);
  for (let i = 0; i < n; i++) {
    const at = ifd + 2 + i * 12;
    if (at + 12 > t.length) break;
    if (v.getUint16(at, le) === tag) return at;
  }
  return -1;
}

/** Copy of a TIFF/EXIF block with Orientation set (used after pixels were already rotated). */
export function withTiffOrientation(t: Uint8Array, o: number): Uint8Array {
  const copy = t.slice();
  const at = findTiffTag(copy, 0x0112);
  if (at >= 0) new DataView(copy.buffer).setUint16(at + 8, o, copy[0] === 0x49);
  return copy;
}

/** A minimal big-endian TIFF block holding only the Orientation tag. */
export function orientationTiff(o: number): Uint8Array {
  return new Uint8Array([0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]);
}

// PNG --------------------------------------------------------------------------------------------

const PNG_META: Record<string, string> = { tEXt: 'Text', zTXt: 'Compressed text', iTXt: 'International text', eXIf: 'EXIF (camera, date, GPS)', tIME: 'Modified time' };

export function pngChunks(b: Uint8Array): { type: string; start: number; end: number; data: number; length: number }[] {
  if (b[0] !== 0x89 || ascii(b, 1, 3) !== 'PNG') throw new Error('Not a PNG file');
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out = [];
  let i = 8;
  while (i + 12 <= b.length) {
    const length = v.getUint32(i);
    const type = ascii(b, i + 4, 4);
    const end = i + 12 + length;
    if (end > b.length) break;
    out.push({ type, start: i, end, data: i + 8, length });
    i = end;
    if (type === 'IEND') break;
  }
  return out;
}

export function stripPng(b: Uint8Array): StripResult {
  const removed: string[] = [];
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  for (const c of pngChunks(b)) {
    if (PNG_META[c.type]) { if (!removed.includes(PNG_META[c.type])) removed.push(PNG_META[c.type]); continue; }
    parts.push(b.subarray(c.start, c.end));
  }
  return { bytes: concat(parts), removed };
}

export function pngExif(b: Uint8Array): Uint8Array | null {
  const c = pngChunks(b).find((x) => x.type === 'eXIf');
  return c ? b.slice(c.data, c.data + c.length) : null;
}

// WebP -------------------------------------------------------------------------------------------

function webpChunks(b: Uint8Array) {
  if (ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') throw new Error('Not a WebP file');
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out = [];
  let i = 12;
  while (i + 8 <= b.length) {
    const type = ascii(b, i, 4);
    const length = v.getUint32(i + 4, true);
    const end = Math.min(b.length, i + 8 + length + (length & 1));
    out.push({ type, start: i, end, data: i + 8, length });
    i = end;
  }
  return out;
}

export function webpExif(b: Uint8Array): Uint8Array | null {
  const c = webpChunks(b).find((x) => x.type === 'EXIF');
  if (!c) return null;
  let d = b.slice(c.data, c.data + c.length);
  if (ascii(d, 0, 6) === 'Exif\0\0') d = d.slice(6);
  return d;
}

export function stripWebp(b: Uint8Array): StripResult {
  const removed: string[] = [];
  const parts: Uint8Array[] = [];
  for (const c of webpChunks(b)) {
    if (c.type === 'EXIF') { removed.push('EXIF (camera, date, GPS)'); continue; }
    if (c.type === 'XMP ') { removed.push('XMP'); continue; }
    const chunk = b.slice(c.start, c.end);
    if (c.type === 'VP8X') chunk[8] &= ~(0x08 | 0x04);
    parts.push(chunk);
  }
  const body = concat([new Uint8Array([0x57, 0x45, 0x42, 0x50]), ...parts]);
  const head = new Uint8Array(8);
  head.set([0x52, 0x49, 0x46, 0x46]);
  new DataView(head.buffer).setUint32(4, body.length, true);
  return { bytes: concat([head, body]), removed };
}

// HEIF / AVIF (ISO BMFF) ---------------------------------------------------------------------------

interface Box { type: string; start: number; end: number; data: number }

function boxes(b: Uint8Array, from: number, to: number): Box[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out: Box[] = [];
  let i = from;
  while (i + 8 <= to) {
    let size = v.getUint32(i);
    const type = ascii(b, i + 4, 4);
    let header = 8;
    if (size === 1) { size = Number(v.getBigUint64(i + 8)); header = 16; }
    else if (size === 0) size = to - i;
    if (size < header || i + size > to) break;
    out.push({ type, start: i, end: i + size, data: i + header });
    i += size;
  }
  return out;
}

export interface HeifItem { id: number; type: string; contentType?: string; typeAt: number; extents: { offset: number; length: number }[] }

/** Items in the top-level meta box, with their byte extents resolved to file offsets. */
export function heifItems(b: Uint8Array): HeifItem[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const meta = boxes(b, 0, b.length).find((x) => x.type === 'meta');
  if (!meta) throw new Error('No meta box');
  const kids = boxes(b, meta.data + 4, meta.end);
  const iinf = kids.find((x) => x.type === 'iinf');
  const iloc = kids.find((x) => x.type === 'iloc');
  const idat = kids.find((x) => x.type === 'idat');
  if (!iinf || !iloc) throw new Error('Missing item boxes');
  const items = new Map<number, HeifItem>();
  const iv = b[iinf.data];
  const infeStart = iinf.data + 4 + (iv === 0 ? 2 : 4);
  for (const e of boxes(b, infeStart, iinf.end)) {
    if (e.type !== 'infe') continue;
    const ver = b[e.data];
    if (ver < 2) continue;
    let p = e.data + 4;
    const id = ver === 2 ? v.getUint16(p) : v.getUint32(p);
    p += ver === 2 ? 2 : 4;
    p += 2; // protection index
    const typeAt = p;
    const type = ascii(b, p, 4);
    p += 4;
    let contentType: string | undefined;
    if (type === 'mime') {
      while (p < e.end && b[p] !== 0) p++; // item name
      p++;
      const s = p; while (p < e.end && b[p] !== 0) p++;
      contentType = ascii(b, s, p - s);
    }
    items.set(id, { id, type, contentType, typeAt, extents: [] });
  }
  // iloc
  const lv = b[iloc.data];
  let p = iloc.data + 4;
  const offSize = b[p] >> 4, lenSize = b[p] & 15, baseSize = b[p + 1] >> 4, idxSize = lv >= 1 ? b[p + 1] & 15 : 0;
  p += 2;
  const readN = (n: number) => { let x = 0; for (let k = 0; k < n; k++) x = x * 256 + b[p + k]; p += n; return x; };
  const count = lv < 2 ? readN(2) : readN(4);
  for (let k = 0; k < count; k++) {
    const id = lv < 2 ? readN(2) : readN(4);
    const method = lv >= 1 ? readN(2) & 15 : 0;
    readN(2); // data reference index
    const base = readN(baseSize);
    const n = readN(2);
    const extents: { offset: number; length: number }[] = [];
    for (let e = 0; e < n; e++) {
      if (idxSize) readN(idxSize);
      const off = readN(offSize);
      const len = readN(lenSize);
      const start = method === 1 && idat ? idat.data + base + off : base + off;
      extents.push({ offset: start, length: len });
    }
    const it = items.get(id);
    if (it && (method === 0 || method === 1)) it.extents = extents;
  }
  return [...items.values()];
}

function itemBytes(b: Uint8Array, it: HeifItem): Uint8Array {
  return concat(it.extents.map((e) => b.subarray(e.offset, e.offset + e.length)));
}

const isXmp = (it: HeifItem) => it.type === 'mime' && /rdf\+xml|xmp/i.test(it.contentType || '');

/** TIFF payload of the Exif item, or null. */
export function heifExif(b: Uint8Array): Uint8Array | null {
  const it = heifItems(b).find((x) => x.type === 'Exif');
  if (!it || !it.extents.length) return null;
  const d = itemBytes(b, it);
  const skip = (d[0] << 24 | d[1] << 16 | d[2] << 8 | d[3]) >>> 0;
  const t = d.slice(4 + skip);
  return t[0] === 0x49 || t[0] === 0x4d ? t : null;
}

/**
 * Blank the Exif and XMP items in place: their bytes are zeroed and the item type is renamed so readers
 * skip them. The image data and file layout stay exactly as they were.
 */
export function stripHeif(b: Uint8Array): StripResult {
  const out = b.slice();
  const removed: string[] = [];
  for (const it of heifItems(b)) {
    const label = it.type === 'Exif' ? 'EXIF (camera, date, GPS)' : isXmp(it) ? 'XMP' : '';
    if (!label) continue;
    for (const e of it.extents) out.fill(0, e.offset, e.offset + e.length);
    out.set([0x73, 0x6b, 0x69, 0x70], it.typeAt); // "skip"
    if (!removed.includes(label)) removed.push(label);
  }
  return { bytes: out, removed };
}

/** Copy of a TIFF/EXIF block whose GPS directory is emptied (all location values zeroed). */
export function tiffWithoutGps(t: Uint8Array): Uint8Array {
  const copy = t.slice();
  const at = findTiffTag(copy, 0x8825);
  if (at < 0) return copy;
  const le = copy[0] === 0x49;
  const v = new DataView(copy.buffer);
  const ifd = v.getUint32(at + 8, le);
  if (ifd + 2 > copy.length) return copy;
  const n = v.getUint16(ifd, le);
  const sizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > copy.length) break;
    const bytes = (sizes[v.getUint16(e + 2, le)] || 1) * v.getUint32(e + 4, le);
    if (bytes > 4) { const off = v.getUint32(e + 8, le); if (off + bytes <= copy.length) copy.fill(0, off, off + bytes); }
  }
  copy.fill(0, ifd, Math.min(copy.length, ifd + 2 + n * 12 + 4));
  return copy;
}

/** True when a TIFF/EXIF block has a GPS directory with entries. */
export function tiffHasGps(t: Uint8Array): boolean {
  const at = findTiffTag(t, 0x8825);
  if (at < 0) return false;
  const le = t[0] === 0x49;
  const v = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const ifd = v.getUint32(at + 8, le);
  return ifd + 2 <= t.length && v.getUint16(ifd, le) > 0;
}
