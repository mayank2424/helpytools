/** Picking colours from pixel data, and the pick history. Pure. */
import type { RGB } from '../image-color-palette/logic';
export { hex, rgbText, hslText, isLight } from '../image-color-palette/logic';

/** Colour at (x, y), averaged over a size x size square (1, 3 or 5), clamped to the image. */
export function pickAt(data: Uint8ClampedArray | Uint8Array, w: number, h: number, x: number, y: number, size = 1): { rgb: RGB; alpha: number } {
  const r = Math.floor(size / 2);
  let R = 0, G = 0, B = 0, A = 0, n = 0;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const px = Math.min(w - 1, Math.max(0, Math.round(x) + dx)), py = Math.min(h - 1, Math.max(0, Math.round(y) + dy));
    const i = (py * w + px) * 4;
    R += data[i]; G += data[i + 1]; B += data[i + 2]; A += data[i + 3]; n++;
  }
  return { rgb: [Math.round(R / n), Math.round(G / n), Math.round(B / n)], alpha: Math.round(A / n) };
}

/** Add to the front of the history, without duplicates, keeping at most `max`. */
export function pushHistory(list: string[], hexValue: string, max = 24): string[] {
  return [hexValue, ...list.filter((x) => x !== hexValue)].slice(0, max);
}

/** Move a point by a key press; Shift moves 10. Returns null for other keys. */
export function nudge(key: string, shift: boolean, p: { x: number; y: number }, w: number, h: number): { x: number; y: number } | null {
  const s = shift ? 10 : 1;
  const d: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] };
  if (!d[key]) return null;
  return { x: Math.min(w - 1, Math.max(0, p.x + d[key][0])), y: Math.min(h - 1, Math.max(0, p.y + d[key][1])) };
}
