/** Canvas helpers shared by the social image tools. Small on purpose: no codecs, only the browser's own. */
import { QUALITY_STEPS } from './logic';

export function makeCanvas(w: number, hgt: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hgt));
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  return g;
}

export function toBlob(c: HTMLCanvasElement, type: 'image/png' | 'image/jpeg', quality?: number): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('The browser could not encode this image. Try a smaller size.'))), type, quality));
}

/**
 * Encode a canvas, stepping JPEG quality down until the file fits `maxBytes`. PNG is lossless, so it is
 * encoded once. `fits` is false when even the lowest quality is over the limit.
 */
export async function encodeUnder(c: HTMLCanvasElement, type: 'image/png' | 'image/jpeg', maxBytes = Infinity): Promise<{ blob: Blob; quality: number | null; fits: boolean }> {
  if (type === 'image/png') { const blob = await toBlob(c, type); return { blob, quality: null, fits: blob.size <= maxBytes }; }
  let last: Blob | null = null;
  for (const q of QUALITY_STEPS) {
    last = await toBlob(c, type, q);
    if (last.size <= maxBytes) return { blob: last, quality: q, fits: true };
  }
  return { blob: last!, quality: QUALITY_STEPS[QUALITY_STEPS.length - 1], fits: false };
}

/** Wait for the site's Plex fonts so canvas text uses them. */
export async function fontsReady(weights = ['400', '500', '600', '700']): Promise<void> {
  if (!document.fonts?.load) return;
  try {
    await Promise.all([...weights.map((w) => document.fonts.load(`${w} 40px "Plex Sans"`)), document.fonts.load('500 40px "Plex Mono"'), document.fonts.load('600 40px "Plex Mono"')]);
  } catch { /* fall back to system fonts */ }
}

/**
 * Drag to pan with a pointer, or use the arrow keys (Shift for bigger steps). Calls `onPan(dx, dy)` in
 * element pixels, so the picture follows the pointer.
 */
export function attachPan(el: HTMLElement, onPan: (dx: number, dy: number) => void, onEnd?: () => void): void {
  let last: { x: number; y: number } | null = null;
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); last = { x: e.clientX, y: e.clientY }; el.classList.add('is-dragging'); });
  el.addEventListener('pointermove', (e) => {
    if (!last || !el.hasPointerCapture(e.pointerId)) return;
    const r = el.getBoundingClientRect();
    const k = (el instanceof HTMLCanvasElement && r.width) ? el.width / r.width : 1;
    onPan((e.clientX - last.x) * k, (e.clientY - last.y) * k);
    last = { x: e.clientX, y: e.clientY };
  });
  const up = () => { if (last) { last = null; el.classList.remove('is-dragging'); onEnd?.(); } };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('keydown', (e) => {
    const step = (e.shiftKey ? 40 : 8) * ((el instanceof HTMLCanvasElement && el.getBoundingClientRect().width) ? el.width / el.getBoundingClientRect().width : 1);
    const map: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const d = map[e.key];
    if (!d) return;
    e.preventDefault();
    onPan(d[0], d[1]);
    onEnd?.();
  });
}

/** A smaller copy of a big image for fast previews (at most `max` px on the long side). */
export function previewCopy(full: ImageBitmap | HTMLCanvasElement, max = 1400): HTMLCanvasElement | ImageBitmap {
  const s = Math.min(1, max / Math.max(full.width, full.height));
  if (s >= 1) return full;
  const c = makeCanvas(full.width * s, full.height * s);
  ctx2d(c).drawImage(full, 0, 0, c.width, c.height);
  return c;
}
