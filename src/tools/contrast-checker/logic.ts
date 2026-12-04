/** WCAG 2 contrast maths. Ratios are compared unrounded and shown truncated, never rounded up to a pass. */
import { luminance, over, parseColor, rgbToOklch, oklchToRgb, toHex6, type Rgba } from '../color-converter/logic';

export function contrastRatio(fg: Rgba, bg: Rgba): number {
  const back = bg.a < 1 ? over(bg, { r: 1, g: 1, b: 1, a: 1 }) : bg;
  const front = fg.a < 1 ? over(fg, back) : fg;
  const a = luminance(front), b = luminance(back);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** 4.4999 shows as 4.49, so a displayed number never looks like a pass it is not. */
export const showRatio = (r: number) => `${(Math.floor(r * 100 + 1e-9) / 100).toFixed(2)}:1`;

export interface Check { id: string; label: string; need: number; pass: boolean }

export function checks(ratio: number): Check[] {
  const list: [string, string, number][] = [
    ['aa-normal', 'AA normal text', 4.5], ['aa-large', 'AA large text', 3],
    ['aaa-normal', 'AAA normal text', 7], ['aaa-large', 'AAA large text', 4.5],
    ['ui', 'AA user interface parts and graphics', 3],
  ];
  return list.map(([id, label, need]) => ({ id, label, need, pass: ratio >= need }));
}

/**
 * The closest text colour (same OKLCH chroma and hue, lightness changed) that reaches `target` on `bg`.
 * Returns null if even black or white cannot reach it.
 */
export function suggest(fg: Rgba, bg: Rgba, target: number): string | null {
  if (contrastRatio(fg, bg) >= target) return toHex6(fg);
  const [L, C, H] = rgbToOklch(fg.r, fg.g, fg.b);
  const make = (l: number) => { const [r, g, b] = oklchToRgb(l, C, H); return parseColor(`rgb(${[r, g, b].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(' ')})`)!; };
  let best: { hex: string; d: number } | null = null;
  for (const dir of [-1, 1]) {
    // Walk lightness away from the start until the target is met.
    for (let step = 1; step <= 200; step++) {
      const l = L + dir * step * 0.005;
      if (l < 0 || l > 1) break;
      const c = make(l);
      if (contrastRatio(c, bg) >= target) { const d = Math.abs(l - L); if (!best || d < best.d) best = { hex: toHex6(c), d }; break; }
    }
  }
  if (best) return best.hex;
  for (const x of ['#000000', '#ffffff']) if (contrastRatio(parseColor(x)!, bg) >= target) return x;
  return null;
}
