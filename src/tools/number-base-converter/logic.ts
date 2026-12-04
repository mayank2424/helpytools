/** Convert integers of any size between bases 2 to 36 with BigInt. */

export class BaseError extends Error {}

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
export const MAX_DIGITS = 20000;

const PREFIX: Record<string, number> = { '0b': 2, '0o': 8, '0x': 16 };

/** Parse digits in `base`. Accepts a sign, 0b/0o/0x prefixes matching the base, and _ or space separators. */
export function parseBig(raw: string, base: number): bigint {
  if (!Number.isInteger(base) || base < 2 || base > 36) throw new BaseError('The base must be a whole number from 2 to 36.');
  let s = raw.trim().replace(/[\s_,']/g, '').toLowerCase();
  if (!s) throw new BaseError('Enter a number.');
  let neg = false;
  if (s[0] === '-' || s[0] === '+') { neg = s[0] === '-'; s = s.slice(1); }
  const p = s.slice(0, 2);
  if (PREFIX[p] !== undefined) {
    if (PREFIX[p] !== base) throw new BaseError(`The ${p} prefix means base ${PREFIX[p]}, but the input base is ${base}.`);
    s = s.slice(2);
  }
  if (!s) throw new BaseError('Enter some digits after the sign or prefix.');
  if (s.includes('.')) throw new BaseError('Only whole numbers are supported. Remove the decimal point.');
  if (s.length > MAX_DIGITS) throw new BaseError(`That number has more than ${MAX_DIGITS} digits, which is too long to convert here.`);
  for (const ch of s) {
    const v = DIGITS.indexOf(ch);
    if (v < 0 || v >= base) throw new BaseError(`"${ch}" is not a digit in base ${base}. Base ${base} uses ${base <= 10 ? `0 to ${base - 1}` : `0 to 9 and a to ${DIGITS[base - 1]}`}.`);
  }
  let n: bigint;
  if (base === 10) n = BigInt(s);
  else if (base === 16 || base === 8 || base === 2) n = BigInt(`0${base === 16 ? 'x' : base === 8 ? 'o' : 'b'}${s}`);
  else {
    const B = BigInt(base);
    n = 0n;
    for (const ch of s) n = n * B + BigInt(DIGITS.indexOf(ch));
  }
  return neg ? -n : n;
}

export function toBase(n: bigint, base: number, upper = false): string {
  const s = n.toString(base);
  return upper ? s.toUpperCase() : s;
}

/** Group digits from the right: 4 for binary and hex, 3 for octal and decimal. */
export function group(s: string, size: number, sep = ' '): string {
  const neg = s.startsWith('-');
  const d = neg ? s.slice(1) : s;
  const parts: string[] = [];
  for (let i = d.length; i > 0; i -= size) parts.unshift(d.slice(Math.max(0, i - size), i));
  return (neg ? '-' : '') + parts.join(sep);
}

export const bitLength = (n: bigint) => (n === 0n ? 0 : (n < 0n ? -n : n).toString(2).length);
