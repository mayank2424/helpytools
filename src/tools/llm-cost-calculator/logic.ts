/** LLM cost maths (no DOM). Prices are USD per 1 million tokens. */
import type { ModelPrice } from './prices';

export interface Usage {
  /** Input tokens per call, including any cached part. */
  input: number;
  /** Of the input, tokens read from the prompt cache. */
  cached: number;
  /** Of the input, tokens written to the prompt cache. */
  cacheWrite: number;
  output: number;
  callsPerDay: number;
  daysPerMonth: number;
}

export interface Cost { perCall: number; perDay: number; perMonth: number; perYear: number }

/**
 * Cost of one call. Cached reads use the cached price (or the input price when the model has none); cache writes use
 * the write price (or the input price when there is none listed); the rest of the input is charged at the input price.
 */
export function costPerCall(p: ModelPrice, u: Usage): number {
  const input = Math.max(0, u.input);
  const cached = Math.min(Math.max(0, u.cached), input);
  const write = Math.min(Math.max(0, u.cacheWrite), input - cached);
  const plain = Math.max(0, input - cached - write);
  return (plain * p.input + cached * (p.cachedInput ?? p.input) + write * (p.cacheWrite ?? p.input) + Math.max(0, u.output) * p.output) / 1e6;
}

export function cost(p: ModelPrice, u: Usage): Cost {
  const perCall = costPerCall(p, u);
  const perDay = perCall * Math.max(0, u.callsPerDay);
  const perMonth = perDay * Math.max(0, u.daysPerMonth);
  return { perCall, perDay, perMonth, perYear: perMonth * 12 };
}

/** Dollars with sensible precision: tiny amounts keep two significant digits. */
export function money(n: number): string {
  if (n === 0) return '$0';
  if (n < 0.01) return `$${Number(n.toPrecision(2))}`;
  if (n < 100) return `$${n.toFixed(2)}`;
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

/** Parse a price field: empty or invalid means "not offered" (null). */
export function parsePrice(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
