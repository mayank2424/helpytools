/** Region maths for hiding parts of a picture. Pure; rects are in image pixels. */
import type { Rect, Pt } from '../image-editor/logic';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Rectangle from a drag between two points, clipped to the image. */
export function dragRect(a: Pt, b: Pt, W: number, H: number): Rect {
  const x0 = clamp(Math.min(a.x, b.x), 0, W), y0 = clamp(Math.min(a.y, b.y), 0, H);
  const x1 = clamp(Math.max(a.x, b.x), 0, W), y1 = clamp(Math.max(a.y, b.y), 0, H);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Move a rectangle, keeping it inside the image. */
export function moveRect(r: Rect, dx: number, dy: number, W: number, H: number): Rect {
  return { ...r, x: clamp(r.x + dx, 0, Math.max(0, W - r.w)), y: clamp(r.y + dy, 0, Math.max(0, H - r.h)) };
}

/** Grow or shrink from the bottom right corner, at least `min` pixels, inside the image. */
export function resizeRect(r: Rect, dw: number, dh: number, W: number, H: number, min = 4): Rect {
  return { ...r, w: clamp(r.w + dw, min, W - r.x), h: clamp(r.h + dh, min, H - r.y) };
}

/** Index of the topmost rectangle under p, or -1. */
export function hitRect(rects: Rect[], p: Pt): number {
  for (let i = rects.length - 1; i >= 0; i--) {
    const r = rects[i];
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return i;
  }
  return -1;
}

/** Is a dragged rectangle big enough to keep (avoids accidental taps)? */
export const bigEnough = (r: Rect, W: number, H: number) => r.w >= Math.max(4, Math.max(W, H) / 200) && r.h >= Math.max(4, Math.max(W, H) / 200);

/** Share of the image covered, as a whole percentage (overlaps counted twice). */
export function coverage(rects: Rect[], W: number, H: number): number {
  return Math.round((rects.reduce((s, r) => s + r.w * r.h, 0) / (W * H)) * 100);
}
