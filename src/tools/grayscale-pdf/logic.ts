/** Pure helpers for grayscale-pdf: colour to grey, rectangles and raster sizes. */

export type CsKind = 'gray' | 'rgb' | 'cmyk' | 'lab' | 'tint' | 'other';
export type Rect = [number, number, number, number];
export type Matrix = [number, number, number, number, number, number];

/** Rec. 601 luma, the same weights MuPDF and most PDF tools use for RGB to grey. */
export const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * One grey value (0 black to 1 white) for a colour in a colour space. Separation and DeviceN tints are inks
 * (1 means full ink), so they darken; their exact look depends on the ink, which is not known here.
 */
export function toGray(kind: CsKind, c: ArrayLike<number>): number {
  const v = (i: number) => Math.max(0, Math.min(1, Number(c[i]) || 0));
  let g: number;
  switch (kind) {
    case 'gray': g = v(0); break;
    case 'rgb': g = luma(v(0), v(1), v(2)); break;
    case 'cmyk': { const k = v(3); g = luma((1 - v(0)) * (1 - k), (1 - v(1)) * (1 - k), (1 - v(2)) * (1 - k)); break; }
    case 'lab': g = Math.max(0, Math.min(100, Number(c[0]) || 0)) / 100; break;
    case 'tint': { let s = 0; for (let i = 0; i < c.length; i++) s += v(i); g = 1 - Math.min(1, s / Math.max(1, c.length)); break; }
    default: g = 0;
  }
  return Math.round(g * 10000) / 10000;
}

/** Bounding box of a rectangle after a matrix (a b c d e f). */
export function transformRect(r: Rect, m: Matrix): Rect {
  const pts = [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]].map(([x, y]) => [x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5]]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Intersection of two rectangles (empty means x0 >= x1 or y0 >= y1). Infinite or NaN edges are clamped to `b`. */
export function intersect(a: Rect, b: Rect): Rect {
  const f = (v: number, d: number) => (Number.isFinite(v) ? v : d);
  return [Math.max(f(a[0], b[0]), b[0]), Math.max(f(a[1], b[1]), b[1]), Math.min(f(a[2], b[2]), b[2]), Math.min(f(a[3], b[3]), b[3])];
}

export const isEmpty = (r: Rect) => !(r[2] > r[0] && r[3] > r[1]);

/** Whole-pixel box covering `r` at `scale` pixels per point. */
export function pixelBox(r: Rect, scale: number): Rect {
  return [Math.floor(r[0] * scale), Math.floor(r[1] * scale), Math.ceil(r[2] * scale), Math.ceil(r[3] * scale)];
}

/** Pixel size of a page rendered at `dpi`. */
export function rasterSize(widthPt: number, heightPt: number, dpi: number): [number, number] {
  const s = dpi / 72;
  return [Math.max(1, Math.round(widthPt * s)), Math.max(1, Math.round(heightPt * s))];
}

export const DPI_CHOICES = [100, 150, 200, 300] as const;
