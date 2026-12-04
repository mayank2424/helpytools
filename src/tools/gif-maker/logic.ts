/** Frame size, fitting and timing for images to GIF. Pure, unit tested. */

export interface Rect { x: number; y: number; w: number; h: number }

export const MAX_FRAMES = 300;

/** Output frame size: the first image's shape at `width` pixels wide (never wider than `width`). */
export function frameSize(first: { w: number; h: number }, width: number | 'orig'): { w: number; h: number } {
  const w = width === 'orig' ? first.w : Math.max(1, Math.round(width));
  return { w, h: Math.max(1, Math.round((first.h * w) / first.w)) };
}

/** Where to draw an image in a W x H frame: 'contain' fits it whole with bars, 'cover' fills and crops the edges. */
export function fitRect(imgW: number, imgH: number, W: number, H: number, mode: 'contain' | 'cover' | 'stretch'): Rect {
  if (mode === 'stretch') return { x: 0, y: 0, w: W, h: H };
  const s = mode === 'contain' ? Math.min(W / imgW, H / imgH) : Math.max(W / imgW, H / imgH);
  const w = imgW * s;
  const h = imgH * s;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

/**
 * A GIF stores delays in hundredths of a second. Browsers play 0 and 10 ms delays at 100 ms, so 20 ms is the
 * shortest delay that plays as written.
 */
export function delayCs(ms: number): number {
  return Math.max(2, Math.round(ms / 10));
}

/** Delay actually written, in ms. */
export const writtenMs = (ms: number) => delayCs(ms) * 10;

/** One playback of the animation, in ms. */
export function cycleMs(delaysMs: number[]): number {
  return delaysMs.reduce((n, d) => n + writtenMs(d), 0);
}

/** Loop choice to GIF repeat and WebP loop count. GIF: 0 forever, -1 once, n = n more times. WebP: 0 forever, n = n plays. */
export function loopCounts(loop: 'forever' | 'once' | number): { gif: number; webp: number } {
  if (loop === 'forever') return { gif: 0, webp: 0 };
  if (loop === 'once') return { gif: -1, webp: 1 };
  const n = Math.max(1, Math.round(loop));
  return { gif: n === 1 ? -1 : n - 1, webp: n };
}
