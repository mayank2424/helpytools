/**
 * European Central Bank euro foreign exchange reference rates.
 * The daily XML lists how many units of each currency one euro buys; any pair is a cross rate via EUR.
 */

export interface EcbRates {
  /** Reference date, YYYY-MM-DD. */
  date: string;
  /** Units of each currency per 1 EUR, EUR itself included as 1. */
  rates: Record<string, number>;
}

/** Parse eurofxref-daily.xml without a DOM. Throws a plain sentence when the file is not what we expect. */
export function parseEcbXml(xml: string): EcbRates {
  const date = /<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml)?.[1];
  const rates: Record<string, number> = { EUR: 1 };
  const re = /<Cube\s+currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9]+(?:\.[0-9]+)?)['"]\s*\/?>/g;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(xml))) {
    const v = Number(m[2]);
    if (v > 0 && Number.isFinite(v)) { rates[m[1]] = v; n++; }
  }
  if (!date || n < 5) throw new Error('The exchange rate file could not be read.');
  return { date, rates };
}

/** Convert an amount between two currencies through the euro. */
export function convert(amount: number, from: string, to: string, rates: Record<string, number>): number {
  const a = rates[from], b = rates[to];
  if (!a || !b) throw new Error(`No reference rate for ${!a ? from : to}.`);
  if (from === to) return amount;
  return (amount / a) * b;
}

/** Units of `to` for one unit of `from`. */
export const crossRate = (from: string, to: string, rates: Record<string, number>) => convert(1, from, to, rates);

/** Amount with two decimals and en-US grouping: 1234.5 -> "1,234.50". */
export function formatAmount(n: number): string {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

/** A rate with enough digits to be useful at any size: 175.17 -> "175.17", 1.0856 -> "1.0856", 0.0091 -> "0.00910000". */
export function formatRate(n: number): string {
  const digits = n >= 100 ? 2 : n >= 1 ? 4 : n >= 0.01 ? 6 : 8;
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

/** Parse a typed amount: allows grouping commas and spaces, one decimal point. Returns null when unreadable. */
export function parseAmount(s: string): number | null {
  const t = s.replace(/[\s,_]/g, '');
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** "2026-12-02" -> "2 December 2026" (fixed English, no time zone shifts). */
export function formatEcbDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${d} ${months[m - 1]} ${y}`;
}

/** Whole days between the reference date and today (local), for a staleness note. */
export function ageInDays(iso: string, now: Date): number {
  const [y, m, d] = iso.split('-').map(Number);
  const ref = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - ref) / 86_400_000);
}
