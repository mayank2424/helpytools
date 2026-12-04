/// <reference lib="webworker" />
/**
 * The shared image worker: decode, transform and encode batches of images off the main thread.
 * Used by convert, compress, resize, crop, rotate, HEIC to JPG and other image tools.
 */
import { expose } from '../../kit/worker-side';
import { decodeImage, encodeImage, resizePixels, cropPixels, rotateAny, flipPixels, UserError, type Pixels, type EncodeOptions } from './codec';
import { targetSize, centeredRatioBox, type ResizeSpec } from './geometry';
import { FORMAT_INFO, type ImgFormat, type OutFormat } from './formats';
import { jpegExif, heifExif, pngExif, webpExif, jpegWithExif, withTiffOrientation, tiffWithoutGps } from './metadata';

export type Op =
  | { t: 'resize'; spec: ResizeSpec; noEnlarge?: boolean; method?: 'lanczos3' | 'mitchell' | 'catrom' | 'triangle' }
  /** Crop by fractions of the (oriented) image, so one box can apply to many images. */
  | { t: 'crop'; fx: number; fy: number; fw: number; fh: number }
  /** Largest centred crop with this aspect ratio. */
  | { t: 'cropRatio'; ratio: number }
  | { t: 'rotate'; deg: number; fill: string | null }
  | { t: 'flip'; h: boolean; v: boolean };

export interface PipeItem { name: string; bytes?: ArrayBuffer; pixels?: Pixels; size: number; /** Overrides settings.ops for this item. */ ops?: Op[] }
export interface PipeSettings {
  ops: Op[];
  /** 'same' keeps the input format where it can be written (HEIC becomes JPG, TIFF becomes PNG). */
  out: OutFormat | 'same' | 'smaller';
  encode: EncodeOptions;
  /** Copy EXIF from the source into JPG output (orientation reset, since pixels are already upright). */
  keepExif?: boolean;
  /** With keepExif: empty the GPS directory first. */
  dropGps?: boolean;
  /** If the new file is not smaller and nothing visible changed, return the original bytes. */
  skipLarger?: boolean;
}
export interface PipeResult {
  name: string; ok: boolean; error?: string;
  bytes?: ArrayBuffer; format?: OutFormat; width?: number; height?: number;
  inFormat?: ImgFormat; inWidth?: number; inHeight?: number;
  /** The re-encoded file was not smaller, so the original was kept. */
  keptOriginal?: boolean;
}
export type WorkerIn =
  | { kind: 'pipeline'; items: PipeItem[]; settings: PipeSettings }
  | { kind: 'decode'; bytes: ArrayBuffer; name: string; max?: number }
  | { kind: 'encode'; pixels: Pixels; format: OutFormat; options: EncodeOptions };

export const sameOut = (f: ImgFormat): OutFormat => (f === 'heic' ? 'jpeg' : f === 'tiff' || f === 'svg' ? 'png' : f);
/** For compressing: formats that compress badly become PNG (BMP, TIFF, ICO) or JPG (HEIC). */
export const smallerOut = (f: ImgFormat): OutFormat => (f === 'bmp' || f === 'ico' ? 'png' : sameOut(f));

function sourceExif(b: Uint8Array, f: ImgFormat): Uint8Array | null {
  try {
    if (f === 'jpeg') return jpegExif(b);
    if (f === 'heic' || f === 'avif') return heifExif(b);
    if (f === 'png') return pngExif(b);
    if (f === 'webp') return webpExif(b);
  } catch { /* no readable EXIF */ }
  return null;
}

async function applyOps(img: Pixels, ops: Op[]): Promise<Pixels> {
  for (const op of ops) {
    if (op.t === 'resize') {
      const s = targetSize(img.width, img.height, op.spec, op.noEnlarge);
      if (op.spec.mode === 'cover') {
        const box = centeredRatioBox(img.width, img.height, op.spec.width / op.spec.height);
        img = cropPixels(img, box.x, box.y, box.width, box.height);
      }
      img = await resizePixels(img, s.width, s.height, op.method);
    } else if (op.t === 'crop') {
      img = cropPixels(img, op.fx * img.width, op.fy * img.height, op.fw * img.width, op.fh * img.height);
    } else if (op.t === 'cropRatio') {
      const b = centeredRatioBox(img.width, img.height, op.ratio);
      img = cropPixels(img, b.x, b.y, b.width, b.height);
    } else if (op.t === 'rotate') img = rotateAny(img, op.deg, op.fill);
    else if (op.t === 'flip') img = flipPixels(img, op.h, op.v);
  }
  return img;
}

async function pipeline(items: PipeItem[], s: PipeSettings, progress: (p: number, l?: string) => void): Promise<PipeResult[]> {
  const out: PipeResult[] = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    progress(i / items.length, `Working on ${it.name} (${i + 1} of ${items.length})`);
    try {
      const bytes = it.bytes ? new Uint8Array(it.bytes) : null;
      let img: Pixels, inFormat: ImgFormat;
      if (it.pixels) { img = it.pixels; inFormat = 'svg'; }
      else { const d = await decodeImage(bytes!, it.name); img = d.img; inFormat = d.format; }
      const inW = img.width, inH = img.height;
      img = await applyOps(img, it.ops || s.ops);
      const format = s.out === 'same' ? sameOut(inFormat) : s.out === 'smaller' ? smallerOut(inFormat) : s.out;
      let enc = await encodeImage(img, format, s.encode);
      if (s.keepExif && format === 'jpeg' && bytes) {
        const exif = sourceExif(bytes, inFormat);
        if (exif && exif.length < 65000) enc = jpegWithExif(enc, withTiffOrientation(s.dropGps ? tiffWithoutGps(exif) : exif, 1));
      }
      let keptOriginal = false;
      let outFormat = format;
      if (s.skipLarger && bytes && enc.length >= bytes.length && img.width === inW && img.height === inH) {
        enc = bytes; keptOriginal = true; outFormat = inFormat as OutFormat;
      }
      const buf = enc.byteOffset === 0 && enc.byteLength === enc.buffer.byteLength ? enc.buffer as ArrayBuffer : enc.slice().buffer;
      out.push({ name: it.name, ok: true, bytes: buf, format: outFormat, width: img.width, height: img.height, inFormat, inWidth: inW, inHeight: inH, keptOriginal });
    } catch (e) {
      const msg = e instanceof UserError ? e.message : `${it.name} could not be processed${e instanceof Error && e.message ? ` (${e.message})` : ''}.`;
      out.push({ name: it.name, ok: false, error: msg });
    }
  }
  progress(1, 'Done');
  return out;
}

expose<WorkerIn, unknown>(async (input, progress) => {
  if (input.kind === 'pipeline') return pipeline(input.items, input.settings, progress);
  if (input.kind === 'decode') {
    const { img, format } = await decodeImage(new Uint8Array(input.bytes), input.name).catch((e) => { throw e instanceof UserError ? new Error(e.message) : e; });
    let out = img;
    if (input.max && Math.max(img.width, img.height) > input.max) {
      const s = targetSize(img.width, img.height, { mode: 'long', long: input.max });
      out = await resizePixels(img, s.width, s.height, 'triangle');
    }
    return { pixels: out, format, width: img.width, height: img.height, label: FORMAT_INFO[format].label };
  }
  if (input.kind === 'encode') return encodeImage(input.pixels, input.format, input.options);
  throw new Error('Unknown job');
}, (r) => {
  if (Array.isArray(r)) return (r as PipeResult[]).flatMap((x) => (x.bytes ? [x.bytes] : []));
  if (r instanceof Uint8Array) return [r.buffer as ArrayBuffer];
  const px = (r as { pixels?: Pixels }).pixels;
  return px ? [px.data.buffer as ArrayBuffer] : [];
});
