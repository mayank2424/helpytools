/** Percentage maths. Every function returns null when the answer is undefined (such as dividing by zero). */

const clean = (x: number) => (Number.isFinite(x) ? Number(x.toPrecision(12)) : null);

/** X% of Y */
export const percentOf = (p: number, y: number) => clean((p / 100) * y);

/** X is what % of Y */
export const whatPercent = (x: number, y: number) => (y === 0 ? null : clean((x / y) * 100));

/** Percentage change from A to B (negative is a decrease). */
export const percentChange = (a: number, b: number) => (a === 0 ? null : clean(((b - a) / Math.abs(a)) * 100));

/** X is P% of what? */
export const wholeFromPart = (x: number, p: number) => (p === 0 ? null : clean((x / p) * 100));

/** A value after a P% increase (or decrease when P is negative) is X: what was it before? */
export const beforeChange = (x: number, p: number) => (p === -100 ? null : clean(x / (1 + p / 100)));

/** Apply a P% change to a value. */
export const applyChange = (v: number, p: number) => clean(v * (1 + p / 100));

/** Parse "1,250.5", "12.5%", "-3". */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(/[,\s_]/g, '').replace(/%$/, '');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return Number(t);
}

/** Up to 6 decimals, grouped. */
export function fmt(x: number, maxFrac = 6): string {
  return x.toLocaleString('en-US', { maximumFractionDigits: maxFrac });
}
