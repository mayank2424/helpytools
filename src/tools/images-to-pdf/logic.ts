/** Page layout for images and JPEG orientation. Pure logic. */
import { PAPER, MM } from '../merge-pdf/shared/geometry';

export type PageSize = 'a4' | 'letter' | 'fit';
export type Orientation = 'auto' | 'portrait' | 'landscape';

/** Page size and where the image goes (points, origin bottom-left). Images never upscale past 1 px = 1 pt... unless the page is fixed. */
export function layoutImage(imgW: number, imgH: number, size: PageSize, orient: Orientation, marginMm: number): { page: [number, number]; x: number; y: number; w: number; h: number } {
  const m = marginMm * MM;
  if (size === 'fit') {
    // Page matches the image at 72 DPI-equivalent points, scaled down if huge (max 200 inches is the PDF limit).
    const k = Math.min(1, 14400 / Math.max(imgW, imgH));
    const w = imgW * k, h = imgH * k;
    return { page: [w + 2 * m, h + 2 * m], x: m, y: m, w, h };
  }
  let [pw, ph] = PAPER[size];
  const landscape = orient === 'landscape' || (orient === 'auto' && imgW > imgH);
  if (landscape) [pw, ph] = [ph, pw];
  const aw = pw - 2 * m, ah = ph - 2 * m;
  const s = Math.min(aw / imgW, ah / imgH);
  const w = imgW * s, h = imgH * s;
  return { page: [pw, ph], x: (pw - w) / 2, y: (ph - h) / 2, w, h };
}

/** EXIF orientation (1 to 8) of a JPEG, 1 when absent. */
export function jpegOrientation(b: Uint8Array): number {
  if (b[0] !== 0xff || b[1] !== 0xd8) return 1;
  let i = 2;
  while (i + 4 < b.length) {
    if (b[i] !== 0xff) return 1;
    const marker = b[i + 1];
    const len = (b[i + 2] << 8) | b[i + 3];
    if (marker === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78 && b[i + 6] === 0x69 && b[i + 7] === 0x66) {
      const t = i + 10;
      const le = b[t] === 0x49;
      const u16 = (o: number) => (le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
      const u32 = (o: number) => (le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0 : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0);
      const ifd = t + u32(t + 4);
      const n = u16(ifd);
      for (let k = 0; k < n; k++) {
        const e = ifd + 2 + k * 12;
        if (u16(e) === 0x0112) { const v = u16(e + 8); return v >= 1 && v <= 8 ? v : 1; }
      }
      return 1;
    }
    if (marker === 0xda) return 1;
    i += 2 + len;
  }
  return 1;
}
