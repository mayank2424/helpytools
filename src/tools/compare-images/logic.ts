/** Alignment of two images of different sizes and the pixel difference. Pure, unit tested. */

export interface Size { w: number; h: number }
export interface Placement { x: number; y: number; w: number; h: number; how: 'same' | 'scaled' | 'fitted' }

/** Longest side the comparison works at; bigger images are scaled down first. */
export const MAX_SIDE = 4000;

/** Size the comparison runs at: image A's size, scaled down so the longest side is at most `max`. */
export function workSize(a: Size, max = MAX_SIDE): Size {
  const s = Math.min(1, max / Math.max(a.w, a.h));
  return { w: Math.max(1, Math.round(a.w * s)), h: Math.max(1, Math.round(a.h * s)) };
}

/**
 * Where image B is drawn inside the frame of size `frame` (A's size). Same size: as is. Same shape (aspect ratios
 * within 1%): scaled to fill the frame. Different shape: scaled to fit inside, centred, keeping its proportions.
 */
export function placeB(a: Size, b: Size, frame: Size = a): Placement {
  if (a.w === b.w && a.h === b.h && frame.w === a.w && frame.h === a.h) return { x: 0, y: 0, w: a.w, h: a.h, how: 'same' };
  const ra = a.w / a.h;
  const rb = b.w / b.h;
  if (Math.abs(ra - rb) / ra <= 0.01) return { x: 0, y: 0, w: frame.w, h: frame.h, how: a.w === b.w && a.h === b.h ? 'same' : 'scaled' };
  const s = Math.min(frame.w / b.w, frame.h / b.h);
  const w = Math.max(1, Math.round(b.w * s));
  const h = Math.max(1, Math.round(b.h * s));
  return { x: Math.round((frame.w - w) / 2), y: Math.round((frame.h - h) / 2), w, h, how: 'fitted' };
}

/** A plain sentence on how the two images were lined up. */
export function alignText(a: Size, b: Size, frame: Size, p: Placement): string {
  const at = frame.w === a.w && frame.h === a.h ? '' : ` Both were compared at ${frame.w}x${frame.h} to keep it quick.`;
  if (p.how === 'same') return `Both images are ${a.w}x${a.h}, so they were compared pixel for pixel.${at}`;
  if (p.how === 'scaled') return `Image B (${b.w}x${b.h}) has the same shape as image A (${a.w}x${a.h}), so it was scaled to match A.${at}`;
  return `Image B (${b.w}x${b.h}) has a different shape from image A (${a.w}x${a.h}), so it was scaled to fit inside A's frame and centred. The uncovered edges count as changed.${at}`;
}

export interface DiffResult { changed: number; total: number; maxDelta: number; image: Uint8ClampedArray }

/** Highlight colour for changed pixels. */
export const HIGHLIGHT: [number, number, number] = [230, 40, 60];

/**
 * Compare two RGBA buffers of the same size. A pixel counts as changed when any channel (alpha included) differs by
 * more than `tolerance` (0 to 255). The returned image shows unchanged pixels as a faint grey copy of A and changed
 * pixels in the highlight colour.
 */
export function diffPixels(a: Uint8ClampedArray, b: Uint8ClampedArray, w: number, h: number, tolerance = 0): DiffResult {
  const total = w * h;
  if (a.length < total * 4 || b.length < total * 4) throw new Error('The two images must be the same size.');
  const out = new Uint8ClampedArray(total * 4);
  let changed = 0;
  let maxDelta = 0;
  for (let i = 0; i < total * 4; i += 4) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]), Math.abs(a[i + 3] - b[i + 3]));
    if (d > maxDelta) maxDelta = d;
    if (d > tolerance) {
      changed++;
      out[i] = HIGHLIGHT[0]; out[i + 1] = HIGHLIGHT[1]; out[i + 2] = HIGHLIGHT[2]; out[i + 3] = 255;
    } else {
      const grey = (a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114) * (a[i + 3] / 255) + 255 * (1 - a[i + 3] / 255);
      const v = 255 - (255 - grey) * 0.25;
      out[i] = v; out[i + 1] = v; out[i + 2] = v; out[i + 3] = 255;
    }
  }
  return { changed, total, maxDelta, image: out };
}

/** "12.34%", "under 0.01%" or "0%". */
export function percentText(changed: number, total: number): string {
  if (!total || !changed) return '0%';
  const p = (changed / total) * 100;
  if (p < 0.01) return 'under 0.01%';
  return `${Number(p.toFixed(2))}%`;
}
