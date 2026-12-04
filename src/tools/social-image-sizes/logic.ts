/** Pure crop math shared by the social image tools (sizes, carousel, avatar, thumbnail). */

export interface Rect { sx: number; sy: number; sw: number; sh: number }

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The part of a source image that fills a dstW × dstH frame (cover), centred on the focal point
 * (fx, fy are 0..1 of the source) as far as the edges allow. `zoom` (1 or more) crops tighter.
 */
export function coverRect(srcW: number, srcH: number, dstW: number, dstH: number, fx = 0.5, fy = 0.5, zoom = 1): Rect {
  const scale = Math.max(dstW / srcW, dstH / srcH) * Math.max(1, zoom);
  const sw = Math.min(srcW, dstW / scale);
  const sh = Math.min(srcH, dstH / scale);
  const sx = clamp(fx * srcW - sw / 2, 0, srcW - sw);
  const sy = clamp(fy * srcH - sh / 2, 0, srcH - sh);
  return { sx, sy, sw, sh };
}

/**
 * Move a focal point by a drag of (dx, dy) pixels on a preview of size viewW × viewH, so the picture
 * follows the pointer. Returns the new focal point, kept within the range that still changes the crop.
 */
export function panFocal(f: { x: number; y: number }, dx: number, dy: number, srcW: number, srcH: number, viewW: number, viewH: number, zoom = 1): { x: number; y: number } {
  const r = coverRect(srcW, srcH, viewW, viewH, f.x, f.y, zoom);
  const perPx = r.sw / viewW; // source pixels per preview pixel
  const halfX = r.sw / 2 / srcW, halfY = r.sh / 2 / srcH;
  const cx = (r.sx + r.sw / 2) / srcW - (dx * perPx) / srcW;
  const cy = (r.sy + r.sh / 2) / srcH - (dy * perPx) / srcH;
  return { x: clamp(cx, halfX, 1 - halfX), y: clamp(cy, halfY, 1 - halfY) };
}

/** File name for a slot export: "instagram-feed-square-1080x1080.jpg". */
export function slotFileName(id: string, w: number, h: number, ext: string): string {
  return `${id}-${w}x${h}.${ext}`;
}

/** JPEG qualities tried, best first, when a file must fit under a byte limit. */
export const QUALITY_STEPS = [0.92, 0.86, 0.8, 0.72, 0.64, 0.56, 0.48, 0.4];

/** Greatest common divisor, for showing ratios like 16:9. */
export function ratioLabel(w: number, h: number): string {
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  const d = g(w, h);
  const a = w / d, b = h / d;
  if (a > 50 || b > 50) return `${(w / h).toFixed(2)}:1`;
  return `${a}:${b}`;
}
