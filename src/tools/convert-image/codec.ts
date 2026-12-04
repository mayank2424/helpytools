/// <reference lib="webworker" />
/**
 * Worker-side image codecs: decode anything we can read into RGBA pixels, transform, and encode to any
 * output format. Big codecs (jSquash, libheif, gifenc) are imported on first use.
 */
import { sniff, FORMAT_INFO, unreadableMessage, type ImgFormat, type OutFormat } from './formats';
import { decodeTiff, encodeBmp, encodeIco, readIcoEntries, decodeIcoDib, type Pixels } from './containers';

export type { Pixels };

export class UserError extends Error {}

const imageData = (p: Pixels) => (p instanceof ImageData ? p : new ImageData(p.data as unknown as Uint8ClampedArray<ArrayBuffer>, p.width, p.height));
const fresh = (p: Pixels): ImageData => {
  // jSquash reads data.buffer directly, so hand it a tightly sized buffer.
  const d = p.data.byteOffset === 0 && p.data.byteLength === p.data.buffer.byteLength ? p.data : p.data.slice();
  return new ImageData(d as unknown as Uint8ClampedArray<ArrayBuffer>, p.width, p.height);
};

// Decoding -----------------------------------------------------------------------------------------

async function nativeDecode(bytes: Uint8Array, mime: string): Promise<Pixels> {
  const bmp = await createImageBitmap(new Blob([bytes as BlobPart], { type: mime }));
  try {
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) throw new Error('No canvas');
    g.drawImage(bmp, 0, 0);
    const d = g.getImageData(0, 0, bmp.width, bmp.height);
    return { data: d.data, width: d.width, height: d.height };
  } finally { bmp.close(); }
}

let heif: Promise<{ HeifDecoder: new () => { decode(b: Uint8Array): HeifImage[] } }> | null = null;
interface HeifImage { get_width(): number; get_height(): number; is_primary?(): boolean; display(d: { data: Uint8ClampedArray; width: number; height: number }, cb: (r: unknown) => void): void; free(): void }

export async function decodeHeic(bytes: Uint8Array): Promise<Pixels> {
  if (!heif) {
    heif = import('libheif-js/libheif-wasm/libheif-bundle.mjs').then((m) => (m as unknown as { default: () => unknown }).default() as never);
  }
  const lib = await heif;
  const images = new lib.HeifDecoder().decode(bytes);
  if (!images || !images.length) throw new Error('No HEIC image found');
  try {
    const img = images.find((i) => i.is_primary?.()) || images[0];
    const width = img.get_width(), height = img.get_height();
    const data = new Uint8ClampedArray(width * height * 4);
    await new Promise<void>((res, rej) => img.display({ data, width, height }, (r) => (r ? res() : rej(new Error('HEIC decode failed')))));
    return { data, width, height };
  } finally { images.forEach((i) => { try { i.free(); } catch { /* already freed */ } }); }
}

async function jsquashDecode(bytes: Uint8Array, fmt: ImgFormat): Promise<Pixels> {
  const buf = bytes.slice().buffer;
  let d: ImageData | null = null;
  if (fmt === 'jpeg') d = await (await import('@jsquash/jpeg/decode.js')).default(buf);
  else if (fmt === 'png') d = await (await import('@jsquash/png/decode.js')).default(buf);
  else if (fmt === 'webp') d = await (await import('@jsquash/webp/decode.js')).default(buf);
  else if (fmt === 'avif') d = await (await import('@jsquash/avif/decode.js')).default(buf);
  else if (fmt === 'jxl') d = await (await import('@jsquash/jxl/decode.js')).default(buf);
  if (!d) throw new Error('decode failed');
  return { data: d.data, width: d.width, height: d.height };
}

/** Decode image bytes to RGBA. Throws a UserError with a plain sentence when the file can't be read. */
export async function decodeImage(bytes: Uint8Array, name: string): Promise<{ img: Pixels; format: ImgFormat }> {
  const format = sniff(bytes);
  if (!format) throw new UserError(unreadableMessage(name));
  if (format === 'svg') throw new UserError(`${name} is an SVG. SVG files are drawn on the page, not in the worker.`);
  try {
    if (format === 'heic') return { img: await decodeHeic(bytes), format };
    if (format === 'jxl') return { img: await jsquashDecode(bytes, format), format };
    if (format === 'tiff') {
      try { return { img: await nativeDecode(bytes, 'image/tiff'), format }; }
      catch { return { img: decodeTiff(bytes), format }; }
    }
    if (format === 'ico') {
      try { return { img: await nativeDecode(bytes, 'image/x-icon'), format }; }
      catch {
        const entries = readIcoEntries(bytes).sort((a, b) => b.width * b.height - a.width * a.height);
        const e = entries[0];
        if (!e) throw new Error('empty ico');
        if (e.png) return { img: await nativeDecode(bytes.subarray(e.offset, e.offset + e.length), 'image/png'), format };
        return { img: decodeIcoDib(bytes, e), format };
      }
    }
    try { return { img: await nativeDecode(bytes, FORMAT_INFO[format].mime), format }; }
    catch (e) {
      if (['jpeg', 'png', 'webp', 'avif'].includes(format)) return { img: await jsquashDecode(bytes, format), format };
      throw e;
    }
  } catch (e) {
    if (e instanceof UserError) throw e;
    const detail = e instanceof Error && /TIFF|ICO/.test(e.message) && !/^Not an/.test(e.message) ? ` ${e.message}` : '';
    throw new UserError(detail ? `${name} could not be read.${detail}` : unreadableMessage(name));
  }
}

// Transforms ---------------------------------------------------------------------------------------

export async function resizePixels(img: Pixels, width: number, height: number, method: 'lanczos3' | 'mitchell' | 'catrom' | 'triangle' = 'lanczos3'): Promise<Pixels> {
  width = Math.max(1, Math.round(width)); height = Math.max(1, Math.round(height));
  if (width === img.width && height === img.height) return img;
  const resize = (await import('@jsquash/resize')).default;
  const out = await resize(fresh(img), { width, height, method, fitMethod: 'stretch', premultiply: true, linearRGB: true });
  return { data: out.data, width: out.width, height: out.height };
}

export function cropPixels(img: Pixels, x: number, y: number, w: number, h: number): Pixels {
  x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y));
  w = Math.max(1, Math.min(img.width - x, Math.round(w))); h = Math.max(1, Math.min(img.height - y, Math.round(h)));
  const data = new Uint8ClampedArray(w * h * 4);
  for (let r = 0; r < h; r++) data.set(img.data.subarray(((y + r) * img.width + x) * 4, ((y + r) * img.width + x + w) * 4), r * w * 4);
  return { data, width: w, height: h };
}

/** Exact quarter turns clockwise (no resampling). */
export function rotateQuarter(img: Pixels, turns: number): Pixels {
  const t = ((turns % 4) + 4) % 4;
  if (!t) return img;
  const { width: w, height: h } = img;
  const src = new Uint32Array(img.data.buffer, img.data.byteOffset, w * h);
  const W = t % 2 ? h : w, H = t % 2 ? w : h;
  const dst = new Uint32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = src[y * w + x];
    if (t === 1) dst[x * W + (h - 1 - y)] = v;
    else if (t === 2) dst[(h - 1 - y) * W + (w - 1 - x)] = v;
    else dst[(w - 1 - x) * W + y] = v;
  }
  return { data: new Uint8ClampedArray(dst.buffer), width: W, height: H };
}

export function flipPixels(img: Pixels, horizontal: boolean, vertical: boolean): Pixels {
  if (!horizontal && !vertical) return img;
  const { width: w, height: h } = img;
  const src = new Uint32Array(img.data.buffer, img.data.byteOffset, w * h);
  const dst = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dst[(vertical ? h - 1 - y : y) * w + (horizontal ? w - 1 - x : x)] = src[y * w + x];
  return { data: new Uint8ClampedArray(dst.buffer), width: w, height: h };
}

/** Rotate by any angle (degrees clockwise); the canvas grows to fit and corners get `fill` (null = transparent). */
export function rotateAny(img: Pixels, deg: number, fill: string | null): Pixels {
  const n = ((deg % 360) + 360) % 360;
  if (n % 90 === 0) return rotateQuarter(img, n / 90);
  const rad = (n * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
  const W = Math.round(img.width * cos + img.height * sin), H = Math.round(img.width * sin + img.height * cos);
  const src = new OffscreenCanvas(img.width, img.height);
  src.getContext('2d')!.putImageData(imageData(img), 0, 0);
  const c = new OffscreenCanvas(W, H);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  if (fill) { g.fillStyle = fill; g.fillRect(0, 0, W, H); }
  g.imageSmoothingQuality = 'high';
  g.translate(W / 2, H / 2); g.rotate(rad); g.drawImage(src, -img.width / 2, -img.height / 2);
  const d = g.getImageData(0, 0, W, H);
  return { data: d.data, width: W, height: H };
}

/** Composite on a solid colour, for formats without transparency. */
export function flatten(img: Pixels, bg: [number, number, number]): Pixels {
  const d = new Uint8ClampedArray(img.data.length);
  for (let i = 0; i < d.length; i += 4) {
    const a = img.data[i + 3] / 255;
    d[i] = img.data[i] * a + bg[0] * (1 - a); d[i + 1] = img.data[i + 1] * a + bg[1] * (1 - a); d[i + 2] = img.data[i + 2] * a + bg[2] * (1 - a); d[i + 3] = 255;
  }
  return { data: d, width: img.width, height: img.height };
}

export function hasAlpha(img: Pixels): boolean {
  for (let i = 3; i < img.data.length; i += 4) if (img.data[i] < 255) return true;
  return false;
}

// Encoding -----------------------------------------------------------------------------------------

export interface EncodeOptions {
  /** 0 to 100 for lossy formats. */
  quality?: number;
  lossless?: boolean;
  /** PNG: run oxipng (lossless). */
  optimize?: boolean;
  /** PNG: reduce to at most this many colours first (lossy, much smaller). */
  colors?: number;
  /** Background for formats without transparency. */
  background?: [number, number, number];
  /** ICO sizes. */
  icoSizes?: number[];
}

export async function quantizeTo(img: Pixels, colors: number): Promise<Pixels> {
  const { quantize, applyPalette } = await import('gifenc');
  const rgba = new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength);
  const palette = quantize(rgba, colors, { format: 'rgba4444', oneBitAlpha: false });
  const index = applyPalette(rgba, palette, 'rgba4444');
  const out = new Uint8ClampedArray(img.width * img.height * 4);
  for (let i = 0; i < index.length; i++) {
    const c = palette[index[i]];
    out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = c.length > 3 ? c[3] : 255;
  }
  return { data: out, width: img.width, height: img.height };
}

export async function encodePng(img: Pixels, optimize = false): Promise<Uint8Array> {
  const enc = (await import('@jsquash/png/encode.js')).default;
  let buf: ArrayBuffer = await enc(fresh(img));
  if (optimize) {
    const opt = (await import('@jsquash/oxipng/optimise.js')).default;
    buf = await opt(buf, { level: 2, interlace: false, optimiseAlpha: true });
  }
  return new Uint8Array(buf);
}

export async function encodeGif(img: Pixels): Promise<Uint8Array> {
  const { GIFEncoder, quantize, applyPalette } = await import('gifenc');
  const rgba = new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength);
  const alpha = hasAlpha(img);
  const palette = quantize(rgba, 256, alpha ? { format: 'rgba4444', oneBitAlpha: true } : undefined);
  const index = applyPalette(rgba, palette, alpha ? 'rgba4444' : 'rgb565');
  const enc = GIFEncoder();
  const tIndex = alpha ? palette.findIndex((c) => c[3] === 0) : -1;
  enc.writeFrame(index, img.width, img.height, { palette, transparent: tIndex >= 0, transparentIndex: Math.max(0, tIndex) });
  enc.finish();
  return enc.bytes();
}

/** Square PNGs at each size (image is centred on a transparent square first). */
export async function squarePngs(img: Pixels, sizes: number[], fit: 'contain' | 'cover' = 'contain'): Promise<{ size: number; png: Uint8Array }[]> {
  const sq = squareCanvas(img, fit);
  const out = [];
  for (const s of sizes) out.push({ size: s, png: await encodePng(await resizePixels(sq, s, s), true) });
  return out;
}

export function squareCanvas(img: Pixels, fit: 'contain' | 'cover' = 'contain'): Pixels {
  if (img.width === img.height) return img;
  if (fit === 'cover') {
    const s = Math.min(img.width, img.height);
    return cropPixels(img, (img.width - s) / 2, (img.height - s) / 2, s, s);
  }
  const s = Math.max(img.width, img.height);
  const data = new Uint8ClampedArray(s * s * 4);
  const ox = Math.floor((s - img.width) / 2), oy = Math.floor((s - img.height) / 2);
  for (let y = 0; y < img.height; y++) data.set(img.data.subarray(y * img.width * 4, (y + 1) * img.width * 4), ((y + oy) * s + ox) * 4);
  return { data, width: s, height: s };
}

export async function encodeImage(img: Pixels, fmt: OutFormat, o: EncodeOptions = {}): Promise<Uint8Array> {
  const q = Math.max(1, Math.min(100, Math.round(o.quality ?? 80)));
  const bg = o.background || [255, 255, 255];
  switch (fmt) {
    case 'jpeg': {
      const enc = (await import('@jsquash/jpeg/encode.js')).default;
      return new Uint8Array(await enc(fresh(flatten(img, bg)), { quality: q }));
    }
    case 'png': {
      const src = o.colors && o.colors < 256 * 256 ? await quantizeTo(img, o.colors) : img;
      return encodePng(src, o.optimize || !!o.colors);
    }
    case 'webp': {
      const enc = (await import('@jsquash/webp/encode.js')).default;
      return new Uint8Array(await enc(fresh(img), o.lossless ? { lossless: 1, quality: 100, exact: 1 } : { quality: q }));
    }
    case 'avif': {
      const enc = (await import('@jsquash/avif/encode.js')).default;
      return new Uint8Array(await enc(fresh(img), o.lossless ? { lossless: true } : { quality: q, speed: 6 }));
    }
    case 'jxl': {
      const enc = (await import('@jsquash/jxl/encode.js')).default;
      return new Uint8Array(await enc(fresh(img), o.lossless ? { lossless: true, quality: 100 } : { quality: q, effort: 5 }));
    }
    case 'gif': return encodeGif(img);
    case 'bmp': return encodeBmp(img, bg);
    case 'ico': {
      const max = Math.max(img.width, img.height);
      const sizes = (o.icoSizes || [16, 32, 48, 64, 128, 256]).filter((s) => s <= Math.max(max, 16));
      return encodeIco(await squarePngs(img, sizes.length ? sizes : [16]));
    }
  }
}
