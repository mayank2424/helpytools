/** Invoice maths in integer minor units (cents), so totals never drift. No DOM here. */

export interface Currency { code: string; symbol: string; decimals: number }

export const CURRENCIES: Currency[] = [
  { code: 'USD', symbol: '$', decimals: 2 }, { code: 'EUR', symbol: '€', decimals: 2 }, { code: 'GBP', symbol: '£', decimals: 2 },
  { code: 'INR', symbol: '₹', decimals: 2 }, { code: 'AUD', symbol: 'A$', decimals: 2 }, { code: 'CAD', symbol: 'C$', decimals: 2 },
  { code: 'NZD', symbol: 'NZ$', decimals: 2 }, { code: 'SGD', symbol: 'S$', decimals: 2 }, { code: 'AED', symbol: 'AED ', decimals: 2 },
  { code: 'CHF', symbol: 'CHF ', decimals: 2 }, { code: 'JPY', symbol: '¥', decimals: 0 }, { code: 'CNY', symbol: 'CN¥', decimals: 2 },
  { code: 'KRW', symbol: '₩', decimals: 0 }, { code: 'ZAR', symbol: 'R ', decimals: 2 }, { code: 'BRL', symbol: 'R$', decimals: 2 },
  { code: 'MXN', symbol: 'MX$', decimals: 2 }, { code: 'SEK', symbol: 'kr ', decimals: 2 }, { code: 'NOK', symbol: 'kr ', decimals: 2 },
  { code: 'DKK', symbol: 'kr ', decimals: 2 }, { code: 'PLN', symbol: 'zł ', decimals: 2 }, { code: 'HKD', symbol: 'HK$', decimals: 2 },
  { code: 'PHP', symbol: '₱', decimals: 2 }, { code: 'NGN', symbol: '₦', decimals: 2 }, { code: 'KES', symbol: 'KSh ', decimals: 2 },
];

export const currencyByCode = (code: string): Currency => CURRENCIES.find((c) => c.code === code) || { code, symbol: `${code} `, decimals: 2 };

/**
 * Parse a decimal string ("1,234.5", "12", ".75") into an integer scaled by 10^places, rounding half up.
 * Returns null when the text is not a plain non-negative number.
 */
export function parseScaled(text: string, places: number): number | null {
  const t = String(text).trim().replace(/[,\s_]/g, '');
  if (t === '') return 0;
  const m = /^(\d*)(?:\.(\d*))?$/.exec(t);
  if (!m || (m[1] === '' && (m[2] === undefined || m[2] === ''))) return null;
  const whole = m[1] || '0';
  const frac = m[2] || '';
  const kept = (frac + '0'.repeat(places)).slice(0, places);
  let n = Number(whole) * 10 ** places + Number(kept || '0');
  if (frac.length > places && Number(frac[places]) >= 5) n += 1;
  return Number.isSafeInteger(n) ? n : null;
}

/** a / b rounded half up, for non-negative integers. */
export const divRound = (a: number, b: number): number => Math.floor((2 * a + b) / (2 * b));

export interface LineInput { description: string; qty: string; price: string }
export interface Line { description: string; qtyMilli: number; unitMinor: number; amountMinor: number }
export interface Totals {
  lines: Line[];
  subtotal: number;
  discount: number;
  taxable: number;
  tax: number;
  total: number;
  /** Problems found while reading the inputs, as plain sentences. */
  problems: string[];
}

export interface TotalsInput {
  items: LineInput[];
  decimals: number;
  discountType: 'percent' | 'amount';
  discount: string;
  taxPct: string;
}

export function computeTotals(input: TotalsInput): Totals {
  const problems: string[] = [];
  const lines: Line[] = [];
  input.items.forEach((it, i) => {
    const blank = !it.description.trim() && !String(it.qty).trim() && !String(it.price).trim();
    if (blank) return;
    const qtyMilli = parseScaled(it.qty === '' ? '1' : it.qty, 3);
    const unitMinor = parseScaled(it.price, input.decimals);
    if (qtyMilli === null) { problems.push(`Line ${i + 1}: the quantity should be a number, like 2 or 1.5.`); return; }
    if (unitMinor === null) { problems.push(`Line ${i + 1}: the price should be a number, like 120 or 99.50.`); return; }
    lines.push({ description: it.description.trim(), qtyMilli, unitMinor, amountMinor: divRound(qtyMilli * unitMinor, 1000) });
  });
  const subtotal = lines.reduce((s, l) => s + l.amountMinor, 0);
  let discount = 0;
  if (input.discountType === 'percent') {
    const bp = parseScaled(input.discount, 2); // hundredths of a percent
    if (bp === null) problems.push('The discount should be a percentage, like 10.');
    else if (bp > 10000) problems.push('A discount can not be more than 100%.');
    else discount = divRound(subtotal * bp, 10000);
  } else {
    const d = parseScaled(input.discount, input.decimals);
    if (d === null) problems.push('The discount should be an amount, like 50.');
    else discount = Math.min(subtotal, d);
  }
  const taxable = subtotal - discount;
  let tax = 0;
  const tbp = parseScaled(input.taxPct, 3); // thousandths of a percent
  if (tbp === null) problems.push('The tax rate should be a percentage, like 18 or 8.875.');
  else tax = divRound(taxable * tbp, 100000);
  return { lines, subtotal, discount, taxable, tax, total: taxable + tax, problems };
}

/** 123456 minor units -> "1,234.56" (grouping by thousands). */
export function formatAmount(minor: number, decimals: number): string {
  const neg = minor < 0;
  const abs = Math.abs(minor);
  const unit = 10 ** decimals;
  const whole = Math.floor(abs / unit).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = decimals ? `.${String(abs % unit).padStart(decimals, '0')}` : '';
  return `${neg ? '-' : ''}${whole}${frac}`;
}

export const formatMoney = (minor: number, cur: Currency): string => `${minor < 0 ? '-' : ''}${cur.symbol}${formatAmount(Math.abs(minor), cur.decimals)}`;

/** Quantity in thousandths -> "1.5", "2", "0.125". */
export function formatQty(milli: number): string {
  const whole = Math.floor(milli / 1000);
  const frac = String(milli % 1000).padStart(3, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : String(whole);
}

/** "INV-0041" -> "INV-0042", "2026/9" -> "2026/10", "A" -> "A-2". Keeps zero padding. */
export function nextInvoiceNumber(n: string): string {
  const m = /^(.*?)(\d+)(\D*)$/.exec(n.trim());
  if (!m) return n.trim() ? `${n.trim()}-2` : 'INV-0001';
  const next = String(Number(m[2]) + 1).padStart(m[2].length, '0');
  return `${m[1]}${next}${m[3]}`;
}

/** Safe file name from an invoice number: "INV/2026 #7" -> "invoice-INV-2026-7.pdf". */
export function invoiceFileName(num: string): string {
  const s = num.trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return `invoice${s ? `-${s}` : ''}.pdf`;
}
