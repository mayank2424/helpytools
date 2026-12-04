/** Aspect ratios: simplify a size to a ratio, and work out the missing width or height. */
export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

export interface Ratio { w: number; h: number; decimal: number; name?: string }
const NAMED: [number, number, string][] = [[16, 9, 'Widescreen video'], [9, 16, 'Vertical video'], [4, 3, 'Classic screen'], [3, 4, 'Portrait photo'], [1, 1, 'Square'], [3, 2, 'Photo'], [2, 3, 'Portrait'], [21, 9, 'Ultrawide'], [4, 5, 'Portrait post'], [5, 4, 'Large format'], [2, 1, 'Wide banner'], [1.85, 1, 'Cinema flat'], [2.39, 1, 'Cinema scope']];

export function ratioOf(width: number, height: number): Ratio | null {
  if (!(width > 0) || !(height > 0)) return null;
  const scale = 10 ** Math.max(decimals(width), decimals(height));
  const a = Math.round(width * scale), b = Math.round(height * scale), g = gcd(a, b);
  const decimal = width / height;
  const named = NAMED.find(([w, h]) => Math.abs(w / h - decimal) < 0.006);
  return { w: a / g, h: b / g, decimal: Math.round(decimal * 1000) / 1000, name: named?.[2] };
}
const decimals = (n: number) => { const s = String(n); const i = s.indexOf('.'); return i < 0 ? 0 : Math.min(4, s.length - i - 1); };

/** Parse "16:9", "16x9", "16/9" or "1.85". */
export function parseRatio(text: string): number | null {
  const t = text.trim().toLowerCase();
  const m = t.match(/^(\d+(?:\.\d+)?)\s*[:x×/]\s*(\d+(?:\.\d+)?)$/);
  if (m) { const a = Number(m[1]), b = Number(m[2]); return a > 0 && b > 0 ? a / b : null; }
  const n = Number(t);
  return t && n > 0 ? n : null;
}

/** Fill in the side that is missing. Results are rounded to whole pixels; `even` rounds to even numbers, which video encoders need. */
export function fit(ratio: number, known: { width?: number; height?: number }, even = false): { width: number; height: number } | null {
  if (!(ratio > 0)) return null;
  const round = (n: number) => (even ? Math.round(n / 2) * 2 : Math.round(n));
  if (known.width && known.width > 0) return { width: round(known.width), height: Math.max(1, round(known.width / ratio)) };
  if (known.height && known.height > 0) return { width: Math.max(1, round(known.height * ratio)), height: round(known.height) };
  return null;
}
