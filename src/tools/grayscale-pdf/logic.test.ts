// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as mupdf from 'mupdf';
import { toGray, transformRect, intersect, isEmpty, pixelBox, rasterSize } from './logic';
import { grayscale } from './core';

const fx = (n: string) => new Uint8Array(readFileSync(`tests/fixtures/pdf2/${n}`));

/** Largest difference between colour channels on page `i` rendered at 50 dpi (0 means perfectly grey). */
function colourfulness(bytes: Uint8Array, i = 0) {
  const pix = new mupdf.PDFDocument(bytes).loadPage(i).toPixmap(mupdf.Matrix.scale(50 / 72, 50 / 72), mupdf.ColorSpace.DeviceRGB, false);
  const p = pix.getPixels();
  let d = 0;
  for (let k = 0; k < p.length; k += 3) d = Math.max(d, Math.abs(p[k] - p[k + 1]), Math.abs(p[k + 1] - p[k + 2]));
  return { d, pix };
}

describe('grayscale-pdf logic', () => {
  it('turns colours into grey', () => {
    expect(toGray('gray', [0.5])).toBe(0.5);
    expect(toGray('rgb', [1, 0, 0])).toBe(0.299);
    expect(toGray('rgb', [1, 1, 1])).toBe(1);
    expect(toGray('cmyk', [0, 0, 0, 1])).toBe(0);
    expect(toGray('cmyk', [0, 0, 0, 0])).toBe(1);
    expect(toGray('cmyk', [1, 0, 0, 0])).toBe(0.701);
    expect(toGray('lab', [50, 10, 10])).toBe(0.5);
    expect(toGray('tint', [1])).toBe(0);
    expect(toGray('tint', [0.25])).toBe(0.75);
  });
  it('handles rectangles', () => {
    expect(transformRect([0, 0, 1, 1], [100, 0, 0, 50, 10, 20])).toEqual([10, 20, 110, 70]);
    expect(transformRect([0, 0, 2, 1], [0, 1, -1, 0, 0, 0])).toEqual([-1, 0, 0, 2]);
    expect(intersect([-1e9, -1e9, 1e9, 1e9], [0, 0, 612, 792])).toEqual([0, 0, 612, 792]);
    expect(intersect([Infinity * -1, 0, Infinity, 10], [0, 0, 100, 100])).toEqual([0, 0, 100, 10]);
    expect(isEmpty(intersect([0, 0, 10, 10], [20, 20, 30, 30]))).toBe(true);
    expect(pixelBox([0.4, 1.2, 10.1, 20], 2)).toEqual([0, 2, 21, 40]);
    expect(rasterSize(612, 792, 150)).toEqual([1275, 1650]);
  });
});

describe('grayscale-pdf with MuPDF', () => {
  it('keeps text as text and removes all colour', () => {
    const src = fx('report.pdf');
    expect(colourfulness(src).d).toBeGreaterThan(100);
    const r = grayscale(mupdf, src, 'report.pdf', { mode: 'vector', dpi: 150 });
    expect(r.pages).toBe(3);
    expect(r.rasterised).toBe(0);
    const doc = new mupdf.PDFDocument(r.bytes);
    expect(doc.loadPage(0).toStructuredText('').asText()).toContain('Codename FALCONRIDGE');
    expect(doc.getMetaData('info:Title')).toBe('Quarterly report');
    const { d, pix } = colourfulness(r.bytes);
    expect(d).toBeLessThanOrEqual(2);
    // The red bar sits near the top (y 52 to 102 pt): it must be dark grey there, white near the bottom.
    const w = pix.getWidth(), px = pix.getPixels();
    const at = (xPt: number, yPt: number) => px[(Math.round((yPt * 50) / 72) * w + Math.round((xPt * 50) / 72)) * 3];
    expect(at(500, 60)).toBeLessThan(120);
    expect(at(500, 700)).toBeGreaterThan(240);
  });

  it('turns gradients and photos grey', () => {
    const g = grayscale(mupdf, fx('gradient.pdf'), 'gradient.pdf', { mode: 'vector', dpi: 150 });
    expect(g.shadings).toBe(1);
    const { d, pix } = colourfulness(g.bytes);
    expect(d).toBeLessThanOrEqual(2);
    const w = pix.getWidth(), px = pix.getPixels();
    const row = Math.round((300 * 50) / 72);
    const left = px[(row * w + Math.round((80 * 50) / 72)) * 3], right = px[(row * w + Math.round((530 * 50) / 72)) * 3];
    expect(Math.abs(left - right)).toBeGreaterThan(20); // still a gradient, red to blue have different greys
    expect(new mupdf.PDFDocument(g.bytes).loadPage(0).toStructuredText('').asText()).toContain('Gradient page');
    const p = grayscale(mupdf, fx('photos.pdf'), 'photos.pdf', { mode: 'vector', dpi: 150 });
    expect(colourfulness(p.bytes, 1).d).toBeLessThanOrEqual(2);
  });

  it('rasterises at the chosen dpi', () => {
    const r = grayscale(mupdf, fx('report.pdf'), 'report.pdf', { mode: 'raster', dpi: 100 });
    expect(r.rasterised).toBe(3);
    const doc = new mupdf.PDFDocument(r.bytes);
    expect(doc.loadPage(0).toStructuredText('').asText().trim()).toBe('');
    expect(colourfulness(r.bytes).d).toBeLessThanOrEqual(2);
    const b = doc.loadPage(0).getBounds();
    expect([b[2] - b[0], b[3] - b[1]]).toEqual([612, 792]);
  });

  it('refuses corrupt and locked files', () => {
    expect(() => grayscale(mupdf, fx('corrupt.pdf'), 'corrupt.pdf', { mode: 'vector', dpi: 150 })).toThrow('could not be read as a PDF');
    expect(() => grayscale(mupdf, fx('locked.pdf'), 'locked.pdf', { mode: 'vector', dpi: 150 })).toThrow('password protected');
  });
});
