/** Background removal maths: mask compositing and size limits. Pure, unit tested. */

/** Largest picture the tool takes, in pixels (40 megapixels), to keep memory use sane on phones. */
export const MAX_PIXELS = 40_000_000;

/** "#1a2b3c" or "#abc" to [r, g, b]; null when it is not a hex colour. */
export function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const s = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

/**
 * Put the cut-out over a solid colour: each pixel is foreground * alpha + colour * (1 - alpha), fully opaque.
 * `rgba` is the cut-out (straight alpha). Writes into a new array.
 */
export function flatten(rgba: Uint8ClampedArray | Uint8Array, color: [number, number, number]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3] / 255;
    out[i] = Math.round(rgba[i] * a + color[0] * (1 - a));
    out[i + 1] = Math.round(rgba[i + 1] * a + color[1] * (1 - a));
    out[i + 2] = Math.round(rgba[i + 2] * a + color[2] * (1 - a));
    out[i + 3] = 255;
  }
  return out;
}

/** Share of pixels that are mostly see-through (alpha below 128), 0 to 1. */
export function clearShare(rgba: Uint8ClampedArray | Uint8Array): number {
  let n = 0;
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 128) n++;
  return rgba.length ? n / (rgba.length / 4) : 0;
}

/** Check a picture's size before work starts; returns a plain sentence when it is too big. */
export function sizeProblem(w: number, h: number, max = MAX_PIXELS): string | null {
  if (w * h <= max) return null;
  return `This picture is ${w} by ${h} pixels (${(w * h / 1e6).toFixed(1)} megapixels). The limit is ${max / 1e6} megapixels, so resize it first.`;
}
