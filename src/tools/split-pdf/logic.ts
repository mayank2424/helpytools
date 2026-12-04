/** How to split, as groups of 1-based pages. Pure logic. */
import { everyN, parseRangeGroups } from '../merge-pdf/shared/ranges';

export type SplitMode = 'each' | 'every' | 'ranges' | 'size';

export function splitGroups(mode: SplitMode, total: number, opts: { n?: number; ranges?: string }): { groups: number[][]; error?: string } {
  if (mode === 'each') return { groups: everyN(total, 1) };
  if (mode === 'every') {
    const n = Math.floor(Number(opts.n));
    if (!Number.isFinite(n) || n < 1) return { groups: [], error: 'Enter how many pages each part should have (1 or more).' };
    return { groups: everyN(total, n) };
  }
  if (mode === 'ranges') return parseRangeGroups(opts.ranges || '', total);
  return { groups: [] };
}

/** Parse a size like "2", "2 MB", "500 KB" into bytes (base 1000). */
export function parseSize(input: string, unit: 'KB' | 'MB' = 'MB'): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(kb|mb)?\s*$/i.exec(input);
  if (!m) return null;
  const n = Number(m[1]);
  if (!(n > 0)) return null;
  const u = (m[2] || unit).toUpperCase();
  return Math.round(n * (u === 'KB' ? 1000 : 1_000_000));
}
