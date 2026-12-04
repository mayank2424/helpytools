import { describe, it, expect } from 'vitest';
import { layoutImage, jpegOrientation } from './logic';

describe('layoutImage', () => {
  it('fits a landscape image on an A4 page turned automatically', () => {
    const r = layoutImage(800, 400, 'a4', 'auto', 0);
    expect(r.page[0]).toBeCloseTo(841.89, 2);
    expect(r.page[1]).toBeCloseTo(595.28, 2);
    expect(r.w).toBeCloseTo(841.89, 2);
    expect(r.h).toBeCloseTo(420.945, 2);
    expect(r.y).toBeCloseTo((595.28 - 420.945) / 2, 2);
  });
  it('keeps portrait when asked, with margins', () => {
    const r = layoutImage(100, 100, 'letter', 'portrait', 10);
    expect(r.page).toEqual([612, 792]);
    expect(r.w).toBeCloseTo(612 - 2 * (10 * 72 / 25.4), 3);
  });
  it('fit makes the page the image size', () => {
    expect(layoutImage(640, 480, 'fit', 'auto', 0)).toEqual({ page: [640, 480], x: 0, y: 0, w: 640, h: 480 });
  });
});

describe('jpegOrientation', () => {
  it('reads the orientation tag', () => {
    // SOI, APP1 Exif (big endian), one IFD entry: 0x0112 SHORT 1 value 6.
    const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0];
    const app1 = [0xff, 0xe1, 0, 2 + 6 + tiff.length, 0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
    expect(jpegOrientation(new Uint8Array([0xff, 0xd8, ...app1, 0xff, 0xda]))).toBe(6);
  });
  it('defaults to 1', () => {
    expect(jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xda]))).toBe(1);
    expect(jpegOrientation(new Uint8Array([1, 2, 3]))).toBe(1);
  });
});
