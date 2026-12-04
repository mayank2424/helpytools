import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import exifr from 'exifr';
import { sniff, formatFromName, unreadableMessage, fitWithin } from './formats';
import { encodeBmp, encodeIco, readIcoEntries, decodeIcoDib, decodeTiff } from './containers';
import { stripJpeg, stripPng, stripWebp, stripHeif, jpegExif, heifExif, webpExif, tiffOrientation, orientationTiff, withTiffOrientation, jpegWithExif, tiffWithoutGps, tiffHasGps, jpegSegments } from './metadata';

const fx = (n: string) => new Uint8Array(readFileSync(join(process.cwd(), 'tests/fixtures/image', n)));

describe('sniff', () => {
  it('identifies fixtures by their bytes', () => {
    expect(sniff(fx('photo.jpg'))).toBe('jpeg');
    expect(sniff(fx('photo.png'))).toBe('png');
    expect(sniff(fx('photo.webp'))).toBe('webp');
    expect(sniff(fx('photo.heic'))).toBe('heic');
    expect(sniff(fx('photo.gif'))).toBe('gif');
    expect(sniff(fx('photo.bmp'))).toBe('bmp');
    expect(sniff(fx('photo.tiff'))).toBe('tiff');
    expect(sniff(fx('logo.svg'))).toBe('svg');
    expect(sniff(fx('corrupt.jpg'))).toBeNull();
    expect(sniff(new Uint8Array([0, 0, 0, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66, 0, 0, 0, 0, 0x6d, 0x69, 0x66, 0x31]))).toBe('avif');
    expect(sniff(new Uint8Array([0xff, 0x0a, 0, 0]))).toBe('jxl');
  });
  it('names formats in messages', () => {
    expect(formatFromName('IMG_1.HEIC')).toBe('heic');
    expect(unreadableMessage('a.jpg')).toBe('a.jpg could not be read. It looks damaged or is not really a JPG file.');
    expect(unreadableMessage('a.txt')).toContain('not an image');
    expect(fitWithin(4000, 3000, 1000, 1000)).toEqual({ width: 1000, height: 750 });
  });
});

describe('containers', () => {
  const px = { data: new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 0, 0, 0, 255, 255, 255, 255, 255, 128]), width: 2, height: 2 };
  it('writes a 24-bit BMP', () => {
    const b = encodeBmp(px);
    expect(String.fromCharCode(b[0], b[1])).toBe('BM');
    const v = new DataView(b.buffer);
    expect(v.getUint32(2, true)).toBe(b.length);
    expect(v.getInt32(18, true)).toBe(2);
    expect(v.getUint16(28, true)).toBe(24);
    expect(b.length).toBe(54 + 8 * 2);
    // Bottom row first: pixel (0,1) is blue -> BGR 255,0,0.
    expect([...b.subarray(54, 57)]).toEqual([255, 0, 0]);
    // Transparent green on white becomes white.
    expect([...b.subarray(62 + 3, 62 + 6)]).toEqual([255, 255, 255]);
  });
  it('writes and reads ICO', () => {
    const png = fx('square-1.png');
    const ico = encodeIco([{ size: 16, png }, { size: 256, png }]);
    const e = readIcoEntries(ico);
    expect(e.map((x) => [x.width, x.png])).toEqual([[16, true], [256, true]]);
    expect(e[0].offset).toBe(6 + 32);
    expect(e[1].offset).toBe(6 + 32 + png.length);
  });
  it('decodes a 32-bit DIB inside an ICO', () => {
    const dib = new Uint8Array(40 + 16 + 8);
    const v = new DataView(dib.buffer);
    v.setUint32(0, 40, true); v.setInt32(4, 2, true); v.setInt32(8, 4, true); v.setUint16(12, 1, true); v.setUint16(14, 32, true);
    dib.set([1, 2, 3, 255], 40); // bottom-left pixel BGRA
    const head = new Uint8Array(22); const hv = new DataView(head.buffer);
    hv.setUint16(2, 1, true); hv.setUint16(4, 1, true); head[6] = 2; head[7] = 2; hv.setUint16(12, 32, true); hv.setUint32(14, dib.length, true); hv.setUint32(18, 22, true);
    const ico = new Uint8Array(22 + dib.length); ico.set(head); ico.set(dib, 22);
    const e = readIcoEntries(ico)[0];
    const img = decodeIcoDib(ico, e);
    expect([img.width, img.height]).toEqual([2, 2]);
    expect([...img.data.subarray(8, 12)]).toEqual([3, 2, 1, 255]);
  });
  it('reads the sips TIFF fixture', () => {
    const t = decodeTiff(fx('photo.tiff'));
    expect([t.width, t.height]).toEqual([640, 480]);
    expect(t.data[3]).toBe(255);
  });
});

describe('metadata', () => {
  it('walks JPEG segments to EOI', () => {
    const { segments, eoi } = jpegSegments(fx('gps.jpg'));
    expect(segments.some((s) => s.marker === 0xda)).toBe(true);
    expect(eoi).toBe(fx('gps.jpg').length);
  });
  it('strips GPS from JPEG without touching image data', async () => {
    const src = fx('gps.jpg');
    expect((await exifr.gps(src))?.latitude).toBeCloseTo(51.5073, 3);
    const r = stripJpeg(src);
    expect(r.removed).toEqual(['EXIF (camera, date, GPS)', 'Comment']); // ffmpeg writes a comment segment
    expect(await exifr.gps(r.bytes)).toBeUndefined();
    const sos = (b: Uint8Array) => { const s = jpegSegments(b).segments.find((x) => x.marker === 0xda)!; return b.subarray(s.start); };
    expect(Buffer.from(sos(r.bytes)).equals(Buffer.from(sos(src)))).toBe(true);
  });
  it('keeps orientation only when asked', async () => {
    const r = stripJpeg(fx('rotated.jpg'));
    expect(r.keptOrientation).toBe(6);
    expect(tiffOrientation(jpegExif(r.bytes)!)).toBe(6);
    const all = stripJpeg(fx('rotated.jpg'), false);
    expect(jpegExif(all.bytes)).toBeNull();
  });
  it('strips PNG text and EXIF chunks', async () => {
    const r = stripPng(fx('gps.png'));
    expect(r.removed).toContain('EXIF (camera, date, GPS)');
    expect(r.removed).toContain('Text');
    expect(await exifr.gps(r.bytes)).toBeUndefined();
  });
  it('strips WebP EXIF and clears the flag', () => {
    const src = fx('gps.webp');
    expect(webpExif(src)).not.toBeNull();
    const r = stripWebp(src);
    expect(r.removed).toEqual(['EXIF (camera, date, GPS)']);
    expect(webpExif(r.bytes)).toBeNull();
    expect(new DataView(r.bytes.buffer).getUint32(4, true)).toBe(r.bytes.length - 8);
    expect(r.bytes[20] & 0x08).toBe(0);
  });
  it('blanks HEIC EXIF in place', async () => {
    const src = fx('gps.heic');
    expect(heifExif(src)).not.toBeNull();
    expect((await exifr.gps(src))?.latitude).toBeCloseTo(51.5073, 3);
    const r = stripHeif(src);
    expect(r.removed).toContain('EXIF (camera, date, GPS)');
    expect(r.bytes.length).toBe(src.length);
    expect(heifExif(r.bytes)).toBeNull();
    expect(await exifr.gps(r.bytes).catch(() => undefined)).toBeUndefined();
  });
  it('builds and edits TIFF orientation and GPS', () => {
    expect(tiffOrientation(orientationTiff(8))).toBe(8);
    const exif = jpegExif(fx('gps.jpg'))!;
    expect(tiffHasGps(exif)).toBe(true);
    expect(tiffHasGps(tiffWithoutGps(exif))).toBe(false);
    expect(tiffOrientation(withTiffOrientation(jpegExif(fx('rotated.jpg'))!, 1))).toBe(1);
  });
  it('inserts EXIF into a JPEG', async () => {
    const plain = stripJpeg(fx('gps.jpg')).bytes;
    const back = jpegWithExif(plain, jpegExif(fx('gps.jpg'))!);
    expect((await exifr.gps(back))?.longitude).toBeCloseTo(-0.1277, 3);
  });
});
