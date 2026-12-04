/** Pure helpers for compress-pdf: presets, the target-size ladder, image sizes and a box-filter downscale. */

export interface Level { quality: number; dpi: number }

export type Preset = 'light' | 'balanced' | 'strong';

export const PRESETS: Record<Preset, Level & { label: string; hint: string }> = {
  light: { quality: 80, dpi: 220, label: 'Light', hint: 'JPEG quality 80, images up to 220 dpi. Hard to tell apart from the original.' },
  balanced: { quality: 65, dpi: 150, label: 'Balanced', hint: 'JPEG quality 65, images up to 150 dpi. Good for screens and email.' },
  strong: { quality: 45, dpi: 96, label: 'Strong', hint: 'JPEG quality 45, images up to 96 dpi. Smallest, photos get soft.' },
};

/** Settings tried for a target size, lightest first. */
export const LADDER: Level[] = [
  { quality: 85, dpi: 300 }, { quality: 80, dpi: 220 }, { quality: 72, dpi: 180 }, { quality: 65, dpi: 150 },
  { quality: 55, dpi: 120 }, { quality: 45, dpi: 96 }, { quality: 35, dpi: 72 }, { quality: 25, dpi: 60 },
];

/** Largest image side worth keeping: a full page side at `dpi`. */
export function maxImagePx(pageLongSidePt: number, dpi: number): number {
  return Math.max(16, Math.round((pageLongSidePt / 72) * dpi));
}

/** Scale (w, h) down so the long side fits `maxPx`. Never scales up. */
export function targetDims(w: number, h: number, maxPx: number): [number, number] {
  const long = Math.max(w, h);
  if (long <= maxPx) return [w, h];
  const s = maxPx / long;
  return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))];
}

/**
 * Area-average downscale of 8-bit pixels with `n` components per pixel (no alpha handling needed: callers skip
 * images with alpha). `stride` is bytes per source row.
 */
export function downscale(src: ArrayLike<number>, w: number, h: number, n: number, stride: number, nw: number, nh: number): Uint8Array {
  const out = new Uint8Array(nw * nh * n);
  const sx = w / nw, sy = h / nh;
  const acc = new Float64Array(n);
  for (let y = 0; y < nh; y++) {
    const y0 = y * sy, y1 = y0 + sy;
    for (let x = 0; x < nw; x++) {
      const x0 = x * sx, x1 = x0 + sx;
      acc.fill(0);
      let area = 0;
      for (let yy = Math.floor(y0); yy < Math.min(h, Math.ceil(y1)); yy++) {
        const wy = Math.min(yy + 1, y1) - Math.max(yy, y0);
        if (wy <= 0) continue;
        const row = yy * stride;
        for (let xx = Math.floor(x0); xx < Math.min(w, Math.ceil(x1)); xx++) {
          const wx = Math.min(xx + 1, x1) - Math.max(xx, x0);
          if (wx <= 0) continue;
          const a = wx * wy;
          area += a;
          const p = row + xx * n;
          for (let c = 0; c < n; c++) acc[c] += src[p + c] * a;
        }
      }
      const o = (y * nw + x) * n;
      for (let c = 0; c < n; c++) out[o + c] = Math.round(acc[c] / (area || 1));
    }
  }
  return out;
}

/** "1.5" (MB) to bytes. Accepts a comma as the decimal mark. Null when not a positive number. */
export function parseTargetMB(text: string): number | null {
  const v = Number(String(text).trim().replace(',', '.'));
  if (!Number.isFinite(v) || v <= 0) return null;
  return Math.round(v * 1_000_000);
}

/**
 * Find the lightest ladder step whose result fits. `fits(i)` must be monotonic (once a step fits, stronger steps
 * fit too, which holds closely enough for image recompression). Returns the index, or -1 if even the last one fails.
 */
export async function lightestFit(count: number, fits: (i: number) => Promise<boolean>): Promise<number> {
  let lo = 0, hi = count - 1, best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (await fits(mid)) { best = mid; hi = mid - 1; } else lo = mid + 1;
  }
  return best;
}

/** Plain sentence for the outcome of one file. */
export function outcome(name: string, before: number, after: number | null, fmt: (n: number) => string): string {
  if (after === null || after >= before) return `${name} is already compact: the smallest we could make it was not smaller than ${fmt(before)}, so there is nothing new to download.`;
  const pct = Math.round((1 - after / before) * 100);
  return `${name}: ${fmt(before)} to ${fmt(after)} (${pct}% smaller).`;
}
