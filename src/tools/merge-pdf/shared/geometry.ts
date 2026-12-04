/**
 * Page geometry shared by the PDF tools. Pure logic, no DOM.
 *
 * "Visual" coordinates are what a reader sees: origin at the bottom-left of the displayed page (after /Rotate),
 * x to the right, y up, in PDF points. "Page" coordinates are the PDF user space before rotation.
 */

export type Rotation = 0 | 90 | 180 | 270;
export interface Box { x: number; y: number; width: number; height: number }

export const normRotation = (deg: number): Rotation => ((((Math.round(deg / 90) * 90) % 360) + 360) % 360) as Rotation;

/** Displayed size of a page box with a rotation. */
export function visualSize(width: number, height: number, rot: number): [number, number] {
  return normRotation(rot) % 180 === 0 ? [width, height] : [height, width];
}

/** Map a visual point to page space for a box (usually the crop box) and its /Rotate. */
export function toPage(rot: number, box: Box, vx: number, vy: number): [number, number] {
  const { x, y, width: w, height: h } = box;
  switch (normRotation(rot)) {
    case 90: return [x + w - vy, y + vx];
    case 180: return [x + w - vx, y + h - vy];
    case 270: return [x + vy, y + h - vx];
    default: return [x + vx, y + vy];
  }
}

/** Map a visual rectangle to the page-space rectangle that shows it. */
export function visualRectToPage(rot: number, box: Box, r: Box): Box {
  const [x1, y1] = toPage(rot, box, r.x, r.y);
  const [x2, y2] = toPage(rot, box, r.x + r.width, r.y + r.height);
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) };
}

/** pdf-lib drawText/drawImage rotation (counter-clockwise degrees) that makes content upright on a rotated page. */
export const uprightAngle = (rot: number) => normRotation(rot);

export type Anchor = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right' | 'center';

/**
 * Where a single line of text starts (visual coordinates of its baseline origin) for an anchor.
 * `size` is the font size; the baseline sits `margin` in from the edge.
 */
export function anchorText(anchor: Anchor, pageW: number, pageH: number, textW: number, size: number, margin: number): [number, number] {
  const [v, hz] = anchor === 'center' ? ['middle', 'center'] : anchor.split('-');
  const x = hz === 'left' ? margin : hz === 'right' ? pageW - margin - textW : (pageW - textW) / 2;
  const y = v === 'top' ? pageH - margin - size * 0.75 : v === 'bottom' ? margin : (pageH - size * 0.7) / 2;
  return [x, y];
}

/** Grid for n-up: number of columns and rows, and whether the sheet should be landscape. */
export function nupGrid(perSheet: number, sourceLandscape = false): { cols: number; rows: number; landscape: boolean } {
  switch (perSheet) {
    case 2: return sourceLandscape ? { cols: 1, rows: 2, landscape: false } : { cols: 2, rows: 1, landscape: true };
    case 4: return { cols: 2, rows: 2, landscape: sourceLandscape };
    case 6: return sourceLandscape ? { cols: 2, rows: 3, landscape: false } : { cols: 3, rows: 2, landscape: true };
    case 8: return sourceLandscape ? { cols: 2, rows: 4, landscape: false } : { cols: 4, rows: 2, landscape: true };
    case 9: return { cols: 3, rows: 3, landscape: sourceLandscape };
    case 16: return { cols: 4, rows: 4, landscape: sourceLandscape };
    default: return { cols: 1, rows: 1, landscape: sourceLandscape };
  }
}

/** Sheets for n-up: each sheet lists 1-based page numbers in reading order (left to right, top to bottom). */
export function nupSheets(pageCount: number, perSheet: number): number[][] {
  const out: number[][] = [];
  for (let i = 1; i <= pageCount; i += perSheet) out.push(Array.from({ length: Math.min(perSheet, pageCount - i + 1) }, (_, k) => i + k));
  return out;
}

/**
 * Saddle-stitch booklet imposition. Pads to a multiple of 4 with blanks (0). Returns the printed sides in order,
 * each as [left, right]. Print double-sided, flip on the short edge, fold the stack in half.
 * 8 pages -> [8,1],[2,7],[6,3],[4,5].
 */
export function bookletSides(pageCount: number): [number, number][] {
  const n = Math.max(4, Math.ceil(pageCount / 4) * 4);
  const p = (i: number) => (i <= pageCount ? i : 0);
  const sides: [number, number][] = [];
  for (let s = 0; s < n / 2; s += 2) {
    sides.push([p(n - s), p(s + 1)]);
    sides.push([p(s + 2), p(n - s - 1)]);
  }
  return sides;
}

/** Scale and offset to fit a w by h rectangle inside a cell, centred. */
export function fitInto(w: number, h: number, cellW: number, cellH: number): { scale: number; dx: number; dy: number } {
  const scale = Math.min(cellW / w, cellH / h);
  return { scale, dx: (cellW - w * scale) / 2, dy: (cellH - h * scale) / 2 };
}

/**
 * Where to put the drawing origin of an embedded page (unrotated, w by h) so that, drawn with rotation
 * -rot degrees at scale s, its visual bottom-left lands on (0,0).
 */
export function rotatedOrigin(rot: number, w: number, h: number, s: number): [number, number] {
  switch (normRotation(rot)) {
    case 90: return [0, w * s];
    case 180: return [w * s, h * s];
    case 270: return [h * s, 0];
    default: return [0, 0];
  }
}

export const MM = 72 / 25.4;
export const PAPER: Record<string, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792], legal: [612, 1008], a3: [841.89, 1190.55], a5: [419.53, 595.28] };
