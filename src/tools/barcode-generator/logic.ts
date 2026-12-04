/** Barcodes as a row of black and white modules: Code 128 (letters, digits, symbols), EAN-13 and UPC-A (retail). */
export type Symbology = 'code128' | 'ean13' | 'upca';

// Code 128: bar and space widths for values 0 to 106 (103 to 105 are the start codes, 106 is stop).
const C128 = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
export const C128_PATTERNS = C128;

const widthsToModules = (w: string) => { let out = ''; [...w].forEach((d, i) => { out += (i % 2 === 0 ? '1' : '0').repeat(Number(d)); }); return out; };

/** Code 128 values for the text: code set C for long runs of digits (two digits per symbol), code set B otherwise. */
export function code128Values(text: string): number[] {
  if (!text) throw new Error('Type something to encode.');
  if (![...text].every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) <= 126)) throw new Error('Code 128 here takes letters, digits and common symbols (no accents or emoji).');
  const digitsAt = (i: number) => { let n = 0; while (i + n < text.length && /\d/.test(text[i + n])) n++; return n; };
  const out: number[] = [];
  let set: 'B' | 'C' = digitsAt(0) >= 4 && (digitsAt(0) % 2 === 0 || digitsAt(0) === text.length ? digitsAt(0) % 2 === 0 : true) && digitsAt(0) % 2 === 0 ? 'C' : 'B';
  if (digitsAt(0) >= 4 && digitsAt(0) % 2 === 1 && digitsAt(0) !== text.length) set = 'B';
  out.push(set === 'C' ? 105 : 104);
  let i = 0;
  while (i < text.length) {
    const run = digitsAt(i);
    if (set === 'C') {
      if (run >= 2) { out.push(Number(text.slice(i, i + 2))); i += 2; continue; }
      out.push(100); set = 'B'; continue;
    }
    // In set B: switch to C when at least four digits follow, keeping an even count for C.
    if (run >= 4 && (run % 2 === 0 || i + run === text.length || run >= 5)) {
      if (run % 2 === 1) { out.push(text.charCodeAt(i) - 32); i++; }
      out.push(99); set = 'C'; continue;
    }
    out.push(text.charCodeAt(i) - 32); i++;
  }
  const check = out.reduce((sum, v, k) => sum + v * (k === 0 ? 1 : k), 0) % 103;
  return [...out, check, 106];
}

export const code128 = (text: string) => code128Values(text).map((v) => widthsToModules(C128[v])).join('');

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/** The check digit for 12 digits (EAN-13) or 11 digits (UPC-A). */
export function checkDigit(digits: string): number {
  const d = [...digits].map(Number).reverse();
  const sum = d.reduce((n, v, i) => n + v * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

/** Full 13 digits from 12 (adds the check digit) or 13 (verifies it). */
export function ean13Digits(input: string): string {
  const s = input.replace(/[\s-]/g, '');
  if (!/^\d{12,13}$/.test(s)) throw new Error('EAN-13 needs 12 digits (the check digit is added for you) or all 13.');
  const body = s.slice(0, 12), check = String(checkDigit(body));
  if (s.length === 13 && s[12] !== check) throw new Error(`The last digit should be ${check} for those first 12 digits.`);
  return body + check;
}

export function upcaDigits(input: string): string {
  const s = input.replace(/[\s-]/g, '');
  if (!/^\d{11,12}$/.test(s)) throw new Error('UPC-A needs 11 digits (the check digit is added for you) or all 12.');
  const body = s.slice(0, 11), check = String(checkDigit(body));
  if (s.length === 12 && s[11] !== check) throw new Error(`The last digit should be ${check} for those first 11 digits.`);
  return body + check;
}

export function ean13(digits13: string): string {
  const d = [...digits13].map(Number);
  const parity = PARITY[d[0]];
  let out = '101';
  for (let i = 1; i <= 6; i++) out += (parity[i - 1] === 'L' ? L : G)[d[i]];
  out += '01010';
  for (let i = 7; i <= 12; i++) out += R[d[i]];
  return `${out}101`;
}

export interface Barcode { modules: string; text: string; guards: number[] }

/** Modules ("1" is a bar) plus the readable text under the bars. */
export function encode(kind: Symbology, input: string): Barcode {
  if (kind === 'code128') return { modules: code128(input), text: input, guards: [] };
  const digits = kind === 'ean13' ? ean13Digits(input) : `0${upcaDigits(input)}`;
  return { modules: ean13(digits), text: kind === 'ean13' ? digits : digits.slice(1), guards: [0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94] };
}

/** The barcode as SVG, with a quiet zone on both sides and the text underneath. */
export function barcodeSvg(b: Barcode, opts: { scale?: number; height?: number; showText?: boolean } = {}): string {
  const scale = opts.scale ?? 3, height = opts.height ?? 110, quiet = 10 * scale, showText = opts.showText ?? true;
  const w = b.modules.length * scale + quiet * 2, textH = showText ? 26 : 0, h = height + textH + 16;
  let bars = '', i = 0;
  while (i < b.modules.length) {
    if (b.modules[i] === '0') { i++; continue; }
    let j = i; while (j < b.modules.length && b.modules[j] === '1') j++;
    const tall = b.guards.includes(i) ? 8 : 0;
    bars += `<rect x="${quiet + i * scale}" y="8" width="${(j - i) * scale}" height="${height + tall}"/>`;
    i = j;
  }
  const label = showText ? `<text x="${w / 2}" y="${height + 30}" text-anchor="middle" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="${Math.max(12, scale * 5)}" letter-spacing="${scale}" fill="#000">${b.text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Barcode for ${b.text.replace(/["&<]/g, '')}"><rect width="${w}" height="${h}" fill="#fff"/><g fill="#000">${bars}</g>${label}</svg>`;
}
