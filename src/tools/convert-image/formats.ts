/**
 * Image format facts shared by the image tools: sniffing by magic bytes, labels, extensions and mime types.
 * Pure, no DOM, safe in workers and unit tests.
 */

export type ImgFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'bmp' | 'ico' | 'jxl' | 'heic' | 'tiff' | 'svg';
export type OutFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'bmp' | 'ico' | 'jxl';

export const FORMAT_INFO: Record<ImgFormat, { label: string; ext: string; mime: string; alpha: boolean }> = {
  jpeg: { label: 'JPG', ext: 'jpg', mime: 'image/jpeg', alpha: false },
  png: { label: 'PNG', ext: 'png', mime: 'image/png', alpha: true },
  webp: { label: 'WebP', ext: 'webp', mime: 'image/webp', alpha: true },
  avif: { label: 'AVIF', ext: 'avif', mime: 'image/avif', alpha: true },
  gif: { label: 'GIF', ext: 'gif', mime: 'image/gif', alpha: true },
  bmp: { label: 'BMP', ext: 'bmp', mime: 'image/bmp', alpha: false },
  ico: { label: 'ICO', ext: 'ico', mime: 'image/x-icon', alpha: true },
  jxl: { label: 'JPEG XL', ext: 'jxl', mime: 'image/jxl', alpha: true },
  heic: { label: 'HEIC', ext: 'heic', mime: 'image/heic', alpha: true },
  tiff: { label: 'TIFF', ext: 'tiff', mime: 'image/tiff', alpha: true },
  svg: { label: 'SVG', ext: 'svg', mime: 'image/svg+xml', alpha: true },
};

/** Formats with a quality setting. */
export const LOSSY: OutFormat[] = ['jpeg', 'webp', 'avif', 'jxl'];

/** Every raster input the image tools read (SVG is rasterised on the page). */
export const IMAGE_ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/bmp', 'image/x-icon',
  'image/jxl', 'image/heic', 'image/heif', 'image/tiff', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.ico',
  '.jxl', '.heic', '.heif', '.tif', '.tiff'];
export const IMAGE_ACCEPT_SVG = [...IMAGE_ACCEPT, 'image/svg+xml', '.svg'];

const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));

const HEIF_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1', 'mif2'];

/** Identify an image by its first bytes. Returns null when it is not an image we know. */
export function sniff(b: Uint8Array): ImgFormat | null {
  if (b.length < 4) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b[0] === 0x89 && ascii(b, 1, 3) === 'PNG') return 'png';
  if (ascii(b, 0, 4) === 'GIF8') return 'gif';
  if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp';
  if (b[0] === 0x42 && b[1] === 0x4d && b.length >= 26) return 'bmp';
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0) || (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0 && b[3] === 0x2a)) return 'tiff';
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0 && b.length >= 22) return 'ico';
  if (b[0] === 0xff && b[1] === 0x0a) return 'jxl';
  if (b.length >= 12 && b[0] === 0 && b[1] === 0 && b[2] === 0 && b[3] === 0x0c && ascii(b, 4, 4) === 'JXL ') return 'jxl';
  if (b.length >= 12 && ascii(b, 4, 4) === 'ftyp') {
    const size = Math.min(b.length, ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0 || 32);
    const brands = [ascii(b, 8, 4)];
    for (let i = 16; i + 4 <= size; i += 4) brands.push(ascii(b, i, 4));
    if (brands.includes('avif') || brands.includes('avis')) return 'avif';
    if (brands.some((x) => HEIF_BRANDS.includes(x))) return 'heic';
    return null;
  }
  // SVG: text that starts with markup and has an <svg element early on.
  const head = new TextDecoder().decode(b.subarray(0, 2048)).replace(/^﻿/, '').trimStart();
  if (head.startsWith('<') && /<svg[\s>]/i.test(head)) return 'svg';
  return null;
}

/** The format a file claims by its extension, for messages ("not really a JPG"). */
export function formatFromName(name: string): ImgFormat | null {
  const e = name.toLowerCase().split('.').pop() || '';
  const map: Record<string, ImgFormat> = { jpg: 'jpeg', jpeg: 'jpeg', jfif: 'jpeg', png: 'png', webp: 'webp', avif: 'avif', gif: 'gif', bmp: 'bmp',
    ico: 'ico', jxl: 'jxl', heic: 'heic', heif: 'heic', hif: 'heic', tif: 'tiff', tiff: 'tiff', svg: 'svg' };
  return map[e] || null;
}

/** A plain sentence for a file we could not read. */
export function unreadableMessage(name: string): string {
  const claimed = formatFromName(name);
  return claimed
    ? `${name} could not be read. It looks damaged or is not really a ${FORMAT_INFO[claimed].label} file.`
    : `${name} is not an image this tool can read. Try a JPG, PNG, WebP, AVIF, GIF or HEIC file.`;
}

/** Fit (w, h) inside a box of maxW x maxH without enlarging. */
export function fitWithin(w: number, h: number, maxW: number, maxH: number): { width: number; height: number } {
  if (w <= maxW && h <= maxH) return { width: w, height: h };
  const s = Math.min(maxW / w, maxH / h);
  return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) };
}
