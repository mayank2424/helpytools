/** Numbers to English words: international (million, billion), Indian (lakh, crore), ordinals and cheque wording. */

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion'];
export const MAX_DIGITS = 21;

export interface ParsedNumber { negative: boolean; int: bigint; intStr: string; frac: string }

/** Parse "1,23,456.78", "-42", "1e3" is not accepted (plain digits only). */
export function parseNumberText(s: string): ParsedNumber | null {
  const t = s.trim().replace(/[,\s_]/g, '');
  const m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(t);
  if (!m || (!m[2] && !m[3])) return null;
  const intStr = (m[2] || '0').replace(/^0+(?=\d)/, '');
  if (intStr.length > MAX_DIGITS) return null;
  const frac = (m[3] || '').replace(/0+$/, '');
  const int = BigInt(intStr);
  return { negative: m[1] === '-' && (int > 0n || frac !== ''), int, intStr, frac };
}

function below100(n: number, hyphen = true): string {
  if (n < 20) return ONES[n];
  const t = TENS[Math.floor(n / 10)];
  return n % 10 ? `${t}${hyphen ? '-' : ' '}${ONES[n % 10]}` : t;
}

function below1000(n: number, and: boolean, hyphen = true): string {
  const h = Math.floor(n / 100), r = n % 100;
  if (!h) return below100(r, hyphen);
  return `${ONES[h]} hundred${r ? `${and ? ' and ' : ' '}${below100(r, hyphen)}` : ''}`;
}

export interface WordOpts { and?: boolean; hyphen?: boolean }

/** Whole number in international words: 1234 -> "one thousand two hundred thirty-four". */
export function intToWords(n: bigint, opts: WordOpts = {}): string {
  const and = !!opts.and, hyphen = opts.hyphen !== false;
  if (n === 0n) return 'zero';
  const groups: number[] = [];
  let x = n;
  while (x > 0n) { groups.push(Number(x % 1000n)); x /= 1000n; }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (!g) continue;
    const higher = groups.slice(i + 1).some(Boolean);
    const w = below1000(g, and, hyphen);
    parts.push(i === 0 && and && higher && g < 100 ? `and ${w}` : `${w}${SCALES[i] ? ` ${SCALES[i]}` : ''}`);
  }
  return parts.join(' ');
}

/** Whole number in Indian words: 12345678 -> "one crore twenty-three lakh forty-five thousand six hundred seventy-eight". */
export function intToIndianWords(n: bigint, opts: WordOpts = {}): string {
  const and = !!opts.and, hyphen = opts.hyphen !== false;
  if (n === 0n) return 'zero';
  const parts: string[] = [];
  if (n >= 10000000n) { parts.push(`${intToIndianWords(n / 10000000n, opts)} crore`); n %= 10000000n; }
  const lakh = Number(n / 100000n); n %= 100000n;
  const thousand = Number(n / 1000n); n %= 1000n;
  const rest = Number(n);
  if (lakh) parts.push(`${below100(lakh, hyphen)} lakh`);
  if (thousand) parts.push(`${below100(thousand, hyphen)} thousand`);
  if (rest) parts.push(and && parts.length && rest < 100 ? `and ${below100(rest, hyphen)}` : below1000(rest, and, hyphen));
  return parts.join(' ');
}

const ORD: Record<string, string> = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };

/** "twenty-one" -> "twenty-first", "one hundred" -> "one hundredth". */
export function toOrdinalWords(words: string): string {
  const m = /^(.*?)([a-z]+)$/.exec(words);
  if (!m) return words;
  const [, head, last] = m;
  let o: string;
  if (ORD[last]) o = ORD[last];
  else if (last.endsWith('y')) o = `${last.slice(0, -1)}ieth`;
  else o = `${last}th`;
  return head + o;
}

/** 1 -> "1st", 22 -> "22nd", 113 -> "113th" */
export function ordinalSuffix(n: bigint): string {
  const s = n.toString();
  const last2 = Number(n % 100n), last = Number(n % 10n);
  if (last2 >= 11 && last2 <= 13) return `${s}th`;
  return `${s}${last === 1 ? 'st' : last === 2 ? 'nd' : last === 3 ? 'rd' : 'th'}`;
}

/** Full cardinal words including a sign and a decimal part read digit by digit. */
export function numberToWords(p: ParsedNumber, system: 'intl' | 'indian' = 'intl', opts: WordOpts = {}): string {
  const base = system === 'indian' ? intToIndianWords(p.int, opts) : intToWords(p.int, opts);
  const frac = p.frac ? ` point ${p.frac.split('').map((d) => ONES[Number(d)]).join(' ')}` : '';
  return `${p.negative ? 'minus ' : ''}${base}${frac}`;
}

export const titleCase = (s: string) => s.replace(/(^|[\s-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/ And /g, ' and ');
export const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface Currency { code: string; major: [string, string]; minor: [string, string]; indian?: boolean }
export const CURRENCIES: Currency[] = [
  { code: 'INR', major: ['Rupee', 'Rupees'], minor: ['Paisa', 'Paise'], indian: true },
  { code: 'USD', major: ['Dollar', 'Dollars'], minor: ['Cent', 'Cents'] },
  { code: 'GBP', major: ['Pound', 'Pounds'], minor: ['Penny', 'Pence'] },
  { code: 'EUR', major: ['Euro', 'Euros'], minor: ['Cent', 'Cents'] },
  { code: 'AUD', major: ['Dollar', 'Dollars'], minor: ['Cent', 'Cents'] },
  { code: 'CAD', major: ['Dollar', 'Dollars'], minor: ['Cent', 'Cents'] },
  { code: 'AED', major: ['Dirham', 'Dirhams'], minor: ['Fils', 'Fils'] },
  { code: 'SGD', major: ['Dollar', 'Dollars'], minor: ['Cent', 'Cents'] },
];

/**
 * Cheque wording. INR follows the usual Indian cheque style: "Rupees One Lakh Twenty Three Thousand Only"
 * (Indian grouping, no hyphens). Others: "One Thousand Two Hundred Thirty-Four Dollars and Fifty-Six Cents Only",
 * or with fraction style "One Thousand Two Hundred Thirty-Four and 56/100 Dollars".
 */
export function chequeWords(p: ParsedNumber, cur: Currency, style: 'words' | 'fraction' = 'words', opts: WordOpts = {}): string | null {
  if (p.negative) return null;
  const cents = p.frac ? Math.round(Number(`0.${p.frac}`) * 100) : 0;
  let int = p.int;
  let c = cents;
  if (c === 100) { int += 1n; c = 0; }
  if (cur.indian) {
    const w = titleCase(intToIndianWords(int, { ...opts, hyphen: false }));
    if (style === 'fraction') return `Rupees ${w} and ${String(c).padStart(2, '0')}/100 Only`;
    return `Rupees ${w}${c ? ` and ${titleCase(below100(c, false))} Paise` : ''} Only`;
  }
  const w = titleCase(intToWords(int, opts));
  const major = int === 1n ? cur.major[0] : cur.major[1];
  if (style === 'fraction') return `${w} and ${String(c).padStart(2, '0')}/100 ${cur.major[1]}`;
  return `${w} ${major}${c ? ` and ${titleCase(below100(c))} ${c === 1 ? cur.minor[0] : cur.minor[1]}` : ''} Only`;
}

/** Digits grouped the international (1,234,567) or Indian (12,34,567) way. */
export function groupDigits(intStr: string, system: 'intl' | 'indian'): string {
  if (system === 'indian' && intStr.length > 3) return `${intStr.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${intStr.slice(-3)}`;
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
