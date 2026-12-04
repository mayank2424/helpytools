/**
 * Small image containers written by hand: BMP and ICO writers, an ICO reader and a baseline TIFF reader.
 * Pure functions over bytes, unit tested.
 */

export interface Pixels { data: Uint8ClampedArray; width: number; height: number }

/** 24-bit BMP (bottom-up rows). Transparent pixels are composited on `bg` (default white). */
export function encodeBmp(img: Pixels, bg: [number, number, number] = [255, 255, 255]): Uint8Array {
  const { width: w, height: h, data } = img;
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const size = 54 + rowSize * h;
  const out = new Uint8Array(size);
  const v = new DataView(out.buffer);
  out[0] = 0x42; out[1] = 0x4d;
  v.setUint32(2, size, true); v.setUint32(10, 54, true);
  v.setUint32(14, 40, true); v.setInt32(18, w, true); v.setInt32(22, h, true);
  v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(30, 0, true);
  v.setUint32(34, rowSize * h, true); v.setInt32(38, 2835, true); v.setInt32(42, 2835, true);
  for (let y = 0; y < h; y++) {
    const row = 54 + (h - 1 - y) * rowSize;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = data[i + 3] / 255;
      out[row + x * 3] = Math.round(data[i + 2] * a + bg[2] * (1 - a));
      out[row + x * 3 + 1] = Math.round(data[i + 1] * a + bg[1] * (1 - a));
      out[row + x * 3 + 2] = Math.round(data[i] * a + bg[0] * (1 - a));
    }
  }
  return out;
}

/** ICO file from square PNGs (PNG-in-ICO, read by every current browser and Windows Vista onward). */
export function encodeIco(entries: { size: number; png: Uint8Array }[]): Uint8Array {
  const n = entries.length;
  const total = 6 + 16 * n + entries.reduce((s, e) => s + e.png.length, 0);
  const out = new Uint8Array(total);
  const v = new DataView(out.buffer);
  v.setUint16(0, 0, true); v.setUint16(2, 1, true); v.setUint16(4, n, true);
  let offset = 6 + 16 * n;
  entries.forEach((e, i) => {
    const at = 6 + i * 16;
    out[at] = e.size >= 256 ? 0 : e.size; out[at + 1] = e.size >= 256 ? 0 : e.size;
    out[at + 2] = 0; out[at + 3] = 0;
    v.setUint16(at + 4, 1, true); v.setUint16(at + 6, 32, true);
    v.setUint32(at + 8, e.png.length, true); v.setUint32(at + 12, offset, true);
    out.set(e.png, offset); offset += e.png.length;
  });
  return out;
}

export interface IcoEntry { width: number; height: number; bpp: number; offset: number; length: number; png: boolean }

/** List the images inside an ICO file. */
export function readIcoEntries(b: Uint8Array): IcoEntry[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 6 || v.getUint16(0, true) !== 0 || v.getUint16(2, true) !== 1) throw new Error('Not an ICO file');
  const n = v.getUint16(4, true);
  const list: IcoEntry[] = [];
  for (let i = 0; i < n; i++) {
    const at = 6 + i * 16;
    if (at + 16 > b.length) break;
    const offset = v.getUint32(at + 12, true);
    const length = v.getUint32(at + 8, true);
    if (offset + length > b.length) continue;
    const png = b[offset] === 0x89 && b[offset + 1] === 0x50;
    list.push({ width: b[at] || 256, height: b[at + 1] || 256, bpp: v.getUint16(at + 6, true), offset, length, png });
  }
  return list;
}

/** Decode the BMP (DIB) image inside an ICO entry: 32-bit, or 24-bit with its AND mask. */
export function decodeIcoDib(b: Uint8Array, e: IcoEntry): Pixels {
  const v = new DataView(b.buffer, b.byteOffset + e.offset, e.length);
  const hdr = v.getUint32(0, true);
  const w = v.getInt32(4, true);
  const h = Math.abs(v.getInt32(8, true)) / 2;
  const bpp = v.getUint16(14, true);
  if (bpp !== 32 && bpp !== 24) throw new Error(`This ICO uses ${bpp}-bit colour, which is not supported.`);
  const data = new Uint8ClampedArray(w * h * 4);
  const stride = Math.ceil((w * bpp) / 32) * 4;
  const maskStride = Math.ceil(w / 32) * 4;
  const px = hdr;
  const mask = px + stride * h;
  for (let y = 0; y < h; y++) {
    const src = px + (h - 1 - y) * stride;
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const s = src + x * (bpp / 8);
      data[o] = v.getUint8(s + 2); data[o + 1] = v.getUint8(s + 1); data[o + 2] = v.getUint8(s);
      if (bpp === 32) data[o + 3] = v.getUint8(s + 3);
      else {
        const m = mask + (h - 1 - y) * maskStride + (x >> 3);
        const bit = m < e.length ? (v.getUint8(m) >> (7 - (x & 7))) & 1 : 0;
        data[o + 3] = bit ? 0 : 255;
      }
    }
  }
  return { data, width: w, height: h };
}

// TIFF --------------------------------------------------------------------------------------------

function lzwDecode(input: Uint8Array, expected: number): Uint8Array {
  const out = new Uint8Array(expected);
  let o = 0;
  let dict: Uint8Array[] = [];
  const reset = () => { dict = []; for (let i = 0; i < 256; i++) dict.push(new Uint8Array([i])); dict.push(new Uint8Array(0), new Uint8Array(0)); };
  reset();
  let bitPos = 0;
  let width = 9;
  let prev: Uint8Array | null = null;
  const read = () => {
    let code = 0;
    for (let i = 0; i < width; i++) {
      const byte = input[(bitPos + i) >> 3];
      if (byte === undefined) return 257;
      code = (code << 1) | ((byte >> (7 - ((bitPos + i) & 7))) & 1);
    }
    bitPos += width;
    return code;
  };
  const put = (s: Uint8Array) => { const n = Math.min(s.length, expected - o); out.set(s.subarray(0, n), o); o += n; };
  for (;;) {
    const code = read();
    if (code === 257) break;
    if (code === 256) { reset(); width = 9; prev = null; continue; }
    let entry: Uint8Array;
    if (code < dict.length) entry = dict[code];
    else if (prev) { entry = new Uint8Array(prev.length + 1); entry.set(prev); entry[prev.length] = prev[0]; }
    else throw new Error('Bad LZW data');
    put(entry);
    if (prev) { const n = new Uint8Array(prev.length + 1); n.set(prev); n[prev.length] = entry[0]; dict.push(n); }
    prev = entry;
    // TIFF LZW switches code width one code early.
    if (dict.length + 1 >= 1 << width && width < 12) width++;
    if (o >= expected) break;
  }
  return out;
}

function packBitsDecode(input: Uint8Array, expected: number): Uint8Array {
  const out = new Uint8Array(expected);
  let i = 0, o = 0;
  while (i < input.length && o < expected) {
    const n = (input[i++] << 24) >> 24;
    if (n >= 0) { for (let k = 0; k <= n && o < expected; k++) out[o++] = input[i++]; }
    else if (n !== -128) { const v = input[i++]; for (let k = 0; k < 1 - n && o < expected; k++) out[o++] = v; }
  }
  return out;
}

/** Baseline TIFF reader: first image, 8-bit grey/RGB/RGBA, strips, no compression, LZW or PackBits. */
export function decodeTiff(b: Uint8Array): Pixels {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const le = b[0] === 0x49;
  const u16 = (o: number) => v.getUint16(o, le);
  const u32 = (o: number) => v.getUint32(o, le);
  const ifd = u32(4);
  const count = u16(ifd);
  const tags = new Map<number, number[]>();
  const sizes: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
  for (let i = 0; i < count; i++) {
    const at = ifd + 2 + i * 12;
    const tag = u16(at), type = u16(at + 2), n = u32(at + 4);
    const sz = sizes[type] || 1;
    const base = sz * n <= 4 ? at + 8 : u32(at + 8);
    const vals: number[] = [];
    for (let k = 0; k < Math.min(n, 1 << 16); k++) {
      const o = base + k * sz;
      if (o + sz > b.length) break;
      vals.push(type === 3 ? u16(o) : type === 4 ? u32(o) : b[o]);
    }
    tags.set(tag, vals);
  }
  const get = (t: number, d?: number) => tags.get(t)?.[0] ?? d;
  const width = get(256)!, height = get(257)!;
  if (!width || !height) throw new Error('TIFF has no size');
  if (tags.has(322)) throw new Error('Tiled TIFF files are not supported here.');
  const spp = get(277, 1)!;
  const bits = tags.get(258) || [1];
  if (bits.some((x) => x !== 8)) throw new Error(`This TIFF uses ${bits[0]}-bit samples. Only 8-bit TIFF files can be read here.`);
  const comp = get(259, 1)!;
  if (![1, 5, 32773].includes(comp)) throw new Error('This TIFF uses a compression this tool cannot read.');
  if (get(284, 1) !== 1) throw new Error('Planar TIFF files are not supported here.');
  const photo = get(262, 2)!;
  const predictor = get(317, 1)!;
  const offsets = tags.get(273) || [];
  const counts = tags.get(279) || [];
  const rps = get(278, height)!;
  const rowBytes = width * spp;
  const raw = new Uint8Array(rowBytes * height);
  offsets.forEach((off, s) => {
    const rows = Math.min(rps, height - s * rps);
    if (rows <= 0) return;
    const expected = rows * rowBytes;
    const chunk = b.subarray(off, off + (counts[s] ?? expected));
    const dec = comp === 1 ? chunk.subarray(0, expected) : comp === 5 ? lzwDecode(chunk, expected) : packBitsDecode(chunk, expected);
    if (predictor === 2) for (let r = 0; r < rows; r++) for (let x = spp; x < rowBytes; x++) dec[r * rowBytes + x] = (dec[r * rowBytes + x] + dec[r * rowBytes + x - spp]) & 0xff;
    raw.set(dec.subarray(0, expected), s * rps * rowBytes);
  });
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, p = 0; i < width * height; i++, p += spp) {
    const o = i * 4;
    if (photo === 2 && spp >= 3) { data[o] = raw[p]; data[o + 1] = raw[p + 1]; data[o + 2] = raw[p + 2]; data[o + 3] = spp >= 4 ? raw[p + 3] : 255; }
    else if (photo <= 1) { const g = photo === 0 ? 255 - raw[p] : raw[p]; data[o] = data[o + 1] = data[o + 2] = g; data[o + 3] = spp >= 2 ? raw[p + 1] : 255; }
    else throw new Error('This TIFF colour model is not supported here.');
  }
  return { data, width, height };
}
