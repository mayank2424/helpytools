// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { invert, apply, wordMatrix, baselineAt, ocrScale, joinPages, hasText, emFromBox, type Matrix } from './logic';
import { addTextLayer } from './core';

async function pdfjsItems(bytes: Uint8Array) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: bytes.slice(), verbosity: 0, standardFontDataUrl: `${process.cwd()}/node_modules/pdfjs-dist/standard_fonts/` }).promise;
  const tc = await (await doc.getPage(1)).getTextContent();
  await doc.loadingTask.destroy();
  return tc.items.filter((x) => 'str' in x && x.str.trim()) as { str: string; transform: number[]; width: number }[];
}

// pdf.js viewport transform for a 612 x 792 page at scale 2 (PDF space to canvas pixels).
const VP: Matrix = [2, 0, 0, -2, 0, 1584];

describe('ocr-pdf logic', () => {
  it('inverts and applies matrices', () => {
    const inv = invert(VP);
    expect(apply(inv, 0, 0)).toEqual([0, 792]);
    expect(apply(inv, 1224, 1584)).toEqual([612, 0]);
    expect(() => invert([0, 0, 0, 0, 0, 0])).toThrow();
  });

  it('places a word on its baseline with the right size', () => {
    // A word 200 px wide, top at y 100, baseline at y 172 (so 1 em is 100 px, 50 pt).
    const m = wordMatrix({ t: 'Hello', x0: 100, y0: 100, x1: 300, y1: 180, b0: 172, b1: 172 }, invert(VP), 2.5);
    expect(m.map((v) => Math.round(v * 1000) / 1000)).toEqual([40, 0, 0, 50, 50, 706]);
    expect(emFromBox(100, 172)).toBe(100);
  });

  it('follows a rotated page', () => {
    // pdf.js transform for the same page rotated 90 degrees at scale 1: x' = y, y' = x.
    const rot: Matrix = [0, 1, 1, 0, 0, 0];
    const m = wordMatrix({ t: 'A', x0: 10, y0: 0, x1: 110, y1: 80, b0: 72, b1: 72 }, invert(rot), 1);
    // Baseline runs along +y in PDF space, "up" points to smaller PDF x.
    expect(m.map((v) => Math.round(v * 100) / 100)).toEqual([0, 100, -100, 0, 72, 10]);
  });

  it('reads baselines, scales and text', () => {
    expect(baselineAt({ x0: 0, y0: 100, x1: 100, y1: 110 }, 50)).toBe(105);
    expect(baselineAt({ x0: 5, y0: 100, x1: 5, y1: 110 }, 50)).toBe(100);
    expect(ocrScale(612, 792)).toBeCloseTo(300 / 72, 6);
    expect(ocrScale(2000, 2000) * 2000).toBeCloseTo(Math.sqrt(12_000_000), 3);
    expect(joinPages(['one  ', 'two\n'])).toBe('one\n\n\f\n\ntwo\n');
    expect(hasText('a b c')).toBe(false);
    expect(hasText('This page already has some text.')).toBe(true);
  });
});

describe('ocr-pdf text layer', () => {
  it('adds invisible, extractable words where OCR found them', async () => {
    const src = new Uint8Array(readFileSync('tests/fixtures/pdf2/scan.pdf'));
    expect(await pdfjsItems(src)).toEqual([]);
    const words = [
      { t: 'Scanned', x0: 200, y0: 210, x1: 500, y1: 290, b0: 282, b1: 282 },
      { t: 'Invoice', x0: 530, y0: 210, x1: 800, y1: 290, b0: 282, b1: 282 },
    ];
    const out = await addTextLayer(src, 'scan.pdf', [{ index: 0, transform: VP, words }]);
    const items = await pdfjsItems(out);
    expect(items.map((i) => i.str.trim()).join(' ')).toBe('Scanned Invoice');
    // "Scanned" starts at x 100 pt and its baseline sits at 792 - 141 = 651 pt.
    expect(Math.round(items[0].transform[4])).toBe(100);
    expect(Math.round(items[0].transform[5])).toBe(651);
  });
});
