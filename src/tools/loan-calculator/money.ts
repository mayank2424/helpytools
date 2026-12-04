/** Money formatting shared by the loan, tip and discount calculators. */

export type Grouping = 'intl' | 'indian';

/** 1234567.891 -> "1,234,567.89" or in Indian grouping "12,34,567.89". */
export function groupNumber(x: number, grouping: Grouping = 'intl', decimals = 2): string {
  const neg = x < 0;
  const [int, frac] = Math.abs(x).toFixed(decimals).split('.');
  let g: string;
  if (grouping === 'indian' && int.length > 3) {
    const last3 = int.slice(-3);
    const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    g = `${rest},${last3}`;
  } else g = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}${g}${frac ? `.${frac}` : ''}`;
}

/** "$1,234.50", "₹12,34,567.00", "1,234.50 kr" style is kept simple: the symbol goes first. */
export function money(x: number, symbol = '$', grouping: Grouping = 'intl', decimals = 2): string {
  const s = groupNumber(Math.abs(x), grouping, decimals);
  const sym = symbol.trim();
  const sep = /^[A-Za-z]{2,}$/.test(sym) ? ' ' : '';
  return `${x < 0 ? '-' : ''}${sym}${sep}${s}`;
}

/** Parse a money or number input: "1,00,000", "$1,234.50", "12.5". */
export function parseMoney(s: string): number | null {
  const t = s.trim().replace(/[,\s_]/g, '').replace(/^[^\d.+-]+/, '');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Round to cents, half away from zero, without binary float surprises (1.005 -> 1.01). */
export function round2(x: number): number {
  const s = Math.sign(x);
  return (s * Math.round(Number((Math.abs(x) * 100).toPrecision(15)))) / 100;
}
