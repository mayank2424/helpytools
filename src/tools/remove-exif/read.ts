/** Read metadata with exifr (loaded on demand). WebP EXIF is pulled out first, since exifr does not read WebP. */
import { sniff } from '../convert-image/formats';
import { webpExif } from '../convert-image/metadata';

export type Meta = Record<string, unknown>;

export async function readMetadata(bytes: Uint8Array, opts: { full?: boolean } = {}): Promise<Meta | null> {
  const exifr = (await import('exifr')).default;
  let src: Uint8Array = bytes;
  if (sniff(bytes) === 'webp') {
    const t = webpExif(bytes);
    if (!t) return null;
    src = t;
  }
  const options = opts.full
    ? { tiff: true, exif: true, gps: true, interop: true, ifd1: false, iptc: true, xmp: true, icc: true, jfif: true, ihdr: true, makerNote: false, userComment: true, translateValues: true, reviveValues: true, mergeOutput: false }
    : { tiff: true, exif: true, gps: true, iptc: true, xmp: true, icc: false, ihdr: false, mergeOutput: true };
  try {
    const r = await exifr.parse(src, options as never);
    if (r && !opts.full) {
      const g = await exifr.gps(src).catch(() => undefined);
      if (g) Object.assign(r, g);
    }
    return r || null;
  } catch { return null; }
}
