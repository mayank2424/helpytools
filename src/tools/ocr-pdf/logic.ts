/** Pure helpers for ocr-pdf: map OCR word boxes (image pixels) to invisible PDF text, and assemble plain text. */

export type Matrix = [number, number, number, number, number, number];
export interface Word { t: string; x0: number; y0: number; x1: number; y1: number; /** Baseline y in pixels at x0 and x1. */ b0: number; b1: number }
export interface OcrPage { index: number; transform: Matrix; words: Word[] }

export function invert(m: Matrix): Matrix {
  const [a, b, c, d, e, f] = m;
  const det = a * d - b * c;
  if (!det) throw new Error('The page transform cannot be inverted.');
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

export const apply = (m: Matrix, x: number, y: number): [number, number] => [x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5]];

/** Em size in pixels from the top of a word box to its baseline (Helvetica caps are about 0.72 em tall). */
export const emFromBox = (top: number, baseline: number) => Math.max(1, (baseline - top) / 0.72);

/**
 * Text matrix for one word at font size 1: the word's baseline runs from (x0, b0) to (x1, b1) in pixels, its glyphs
 * stand `em` pixels tall, and `width1` is the word's width in text space at size 1. `toPdf` maps pixels to PDF user space.
 */
export function wordMatrix(w: Word, toPdf: Matrix, width1: number): Matrix {
  const em = emFromBox(w.y0, Math.max(w.b0, w.b1));
  const p0 = apply(toPdf, w.x0, w.b0);
  const p1 = apply(toPdf, w.x1, w.b1);
  // "Up" is perpendicular to the baseline, pointing toward smaller y in the image.
  const len = Math.hypot(w.x1 - w.x0, w.b1 - w.b0) || 1;
  const ux = (w.b1 - w.b0) / len, uy = -(w.x1 - w.x0) / len;
  const pu = apply(toPdf, w.x0 + ux * em, w.b0 + uy * em);
  const k = 1 / (width1 || 1);
  return [(p1[0] - p0[0]) * k, (p1[1] - p0[1]) * k, pu[0] - p0[0], pu[1] - p0[1], p0[0], p0[1]];
}

/** Baseline y at x on a line baseline from (x0, y0) to (x1, y1). */
export function baselineAt(line: { x0: number; y0: number; x1: number; y1: number }, x: number): number {
  if (line.x1 === line.x0) return line.y0;
  return line.y0 + ((x - line.x0) * (line.y1 - line.y0)) / (line.x1 - line.x0);
}

/** Scale for rendering a page for OCR: aim for `dpi`, but keep the image under `maxPixels`. */
export function ocrScale(widthPt: number, heightPt: number, dpi = 300, maxPixels = 12_000_000): number {
  let s = dpi / 72;
  const px = widthPt * s * heightPt * s;
  if (px > maxPixels) s *= Math.sqrt(maxPixels / px);
  return s;
}

/** Plain text of all pages, separated by a form feed (the usual page break in plain text). */
export function joinPages(pages: string[]): string {
  return `${pages.map((p) => p.replace(/\s+$/g, '')).join('\n\n\f\n\n').trim()}\n`;
}

/** A page counts as having text when it has at least this many visible characters. */
export const hasText = (s: string, min = 20) => s.replace(/\s+/g, '').length >= min;
