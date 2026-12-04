/**
 * Colour parsing and conversion: HEX, RGB, HSL, OKLCH and CSS names.
 * Internally a colour is sRGB with channels 0 to 1 (unclamped while converting) plus alpha 0 to 1.
 * OKLab maths follows Bjorn Ottosson's published reference implementation.
 */
import { NAMED } from './names';

export interface Rgba { r: number; g: number; b: number; a: number }
export interface Parsed extends Rgba { /** True when the input (OKLCH) lies outside sRGB and was clipped. */ clipped: boolean; source: 'hex' | 'rgb' | 'hsl' | 'oklch' | 'name' }

let names: Map<string, string> | null = null;
const nameMap = () => (names ||= new Map(NAMED.split(',').map((p) => p.split(':') as [string, string])));

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Trim a number to at most `d` decimals without trailing zeros. */
export function num(v: number, d: number): string {
  const f = Number(v.toFixed(d));
  return String(Object.is(f, -0) ? 0 : f);
}

function parseHex(s: string): Rgba | null {
  const m = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
  if (!m) return null;
  let h = m[1];
  if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 };
}

/** Split the inside of rgb()/hsl()/oklch(): commas or spaces, with an optional "/ alpha". */
function args(inner: string): string[] | null {
  let main = inner.trim();
  let alpha: string | undefined;
  const slash = main.split('/');
  if (slash.length > 2) return null;
  if (slash.length === 2) { main = slash[0].trim(); alpha = slash[1].trim(); }
  const parts = main.includes(',') ? main.split(',').map((x) => x.trim()) : main.split(/\s+/);
  if (alpha !== undefined) { if (main.includes(',')) return null; parts.push(alpha); }
  return parts.filter((p) => p !== '');
}

function alphaOf(s: string | undefined): number | null {
  if (s === undefined) return 1;
  const m = /^(-?\d*\.?\d+)(%?)$/.exec(s);
  if (!m) return null;
  return clamp(m[2] ? Number(m[1]) / 100 : Number(m[1]));
}

function hueOf(s: string): number | null {
  const m = /^(-?\d*\.?\d+)(deg|turn|rad|grad)?$/i.exec(s);
  if (!m) return null;
  const v = Number(m[1]);
  const u = (m[2] || 'deg').toLowerCase();
  const deg = u === 'turn' ? v * 360 : u === 'rad' ? (v * 180) / Math.PI : u === 'grad' ? v * 0.9 : v;
  return ((deg % 360) + 360) % 360;
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, s, l];
}

const toLinear = (c: number) => (Math.abs(c) <= 0.04045 ? c / 12.92 : Math.sign(c) * Math.pow((Math.abs(c) + 0.055) / 1.055, 2.4));
const toGamma = (c: number) => (Math.abs(c) <= 0.0031308 ? 12.92 * c : Math.sign(c) * (1.055 * Math.pow(Math.abs(c), 1 / 2.4) - 0.055));

export function rgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const lr = toLinear(r), lg = toLinear(g), lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToRgb(L: number, A: number, B: number): [number, number, number] {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function rgbToOklch(r: number, g: number, b: number): [number, number, number] {
  const [L, A, B] = rgbToOklab(r, g, b);
  const C = Math.sqrt(A * A + B * B);
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;
  return [L, C, C < 0.0002 ? 0 : H];
}

export function oklchToRgb(L: number, C: number, H: number): [number, number, number] {
  const hr = (H * Math.PI) / 180;
  return oklabToRgb(L, C * Math.cos(hr), C * Math.sin(hr));
}

/** Parse any supported CSS colour. Returns null when the text is not a colour. */
export function parseColor(input: string): Parsed | null {
  const s = input.trim().toLowerCase().replace(/;$/, '').trim();
  if (!s) return null;
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0, clipped: false, source: 'name' };
  const named = nameMap().get(s);
  if (named) return { ...parseHex(named)!, clipped: false, source: 'name' };
  const hex = parseHex(s);
  if (hex) return { ...hex, clipped: false, source: 'hex' };
  const fn = /^(rgba?|hsla?|oklch)\((.*)\)$/.exec(s);
  if (!fn) return null;
  const a = args(fn[2]);
  if (!a || a.length < 3 || a.length > 4) return null;
  const alpha = alphaOf(a[3]);
  if (alpha === null) return null;
  if (fn[1].startsWith('rgb')) {
    const ch = a.slice(0, 3).map((p) => {
      const m = /^(-?\d*\.?\d+)(%?)$/.exec(p);
      if (!m) return NaN;
      return clamp(m[2] ? Number(m[1]) / 100 : Number(m[1]) / 255);
    });
    if (ch.some(Number.isNaN)) return null;
    return { r: ch[0], g: ch[1], b: ch[2], a: alpha, clipped: false, source: 'rgb' };
  }
  if (fn[1].startsWith('hsl')) {
    const h = hueOf(a[0]);
    const sm = /^(\d*\.?\d+)%?$/.exec(a[1]);
    const lm = /^(\d*\.?\d+)%?$/.exec(a[2]);
    if (h === null || !sm || !lm) return null;
    const [r, g, b] = hslToRgb(h, clamp(Number(sm[1]) / 100), clamp(Number(lm[1]) / 100));
    return { r, g, b, a: alpha, clipped: false, source: 'hsl' };
  }
  // oklch(L C H): L as 0 to 1 or a percentage, C as a number (or % of 0.4), H in degrees.
  const lm = /^(\d*\.?\d+)(%?)$/.exec(a[0]);
  const cm = /^(\d*\.?\d+)(%?)$/.exec(a[1]);
  const h = a[2] === 'none' ? 0 : hueOf(a[2]);
  if (!lm || !cm || h === null) return null;
  const L = clamp(lm[2] ? Number(lm[1]) / 100 : Number(lm[1]));
  const C = cm[2] ? (Number(cm[1]) / 100) * 0.4 : Number(cm[1]);
  const [r, g, b] = oklchToRgb(L, C, h);
  const eps = 0.0005;
  const clipped = [r, g, b].some((v) => v < -eps || v > 1 + eps);
  return { r: clamp(r), g: clamp(g), b: clamp(b), a: alpha, clipped, source: 'oklch' };
}

const byte = (v: number) => Math.round(clamp(v) * 255);
const hx = (v: number) => byte(v).toString(16).padStart(2, '0');

export function toHex(c: Rgba): string {
  return `#${hx(c.r)}${hx(c.g)}${hx(c.b)}${c.a < 1 ? hx(c.a) : ''}`;
}

/** Opaque #rrggbb, what <input type=color> needs. */
export const toHex6 = (c: Rgba) => `#${hx(c.r)}${hx(c.g)}${hx(c.b)}`;

export function toRgb(c: Rgba): string {
  const ch = `${byte(c.r)}, ${byte(c.g)}, ${byte(c.b)}`;
  return c.a < 1 ? `rgba(${ch}, ${num(c.a, 3)})` : `rgb(${ch})`;
}

export function toHsl(c: Rgba): string {
  // Round through 8-bit values first so the output matches the hex the user sees.
  const [h, s, l] = rgbToHsl(byte(c.r) / 255, byte(c.g) / 255, byte(c.b) / 255);
  const body = `${num(h, 1)}, ${num(s * 100, 1)}%, ${num(l * 100, 1)}%`;
  return c.a < 1 ? `hsla(${body}, ${num(c.a, 3)})` : `hsl(${body})`;
}

export function toOklch(c: Rgba): string {
  const [L, C, H] = rgbToOklch(c.r, c.g, c.b);
  const body = `${num(L * 100, 2)}% ${num(C, 4)} ${num(H, 2)}`;
  return c.a < 1 ? `oklch(${body} / ${num(c.a, 3)})` : `oklch(${body})`;
}

/** Exact CSS name for this colour, if one exists (opaque only). */
export function nameOf(c: Rgba): string | null {
  if (c.a < 1) return c.a === 0 ? 'transparent' : null;
  const hex = toHex6(c).slice(1);
  for (const [n, v] of nameMap()) if (v === hex) return n;
  return null;
}

export interface AllFormats { hex: string; rgb: string; hsl: string; oklch: string; name: string | null }

export function formats(c: Rgba): AllFormats {
  return { hex: toHex(c), rgb: toRgb(c), hsl: toHsl(c), oklch: toOklch(c), name: nameOf(c) };
}

export const NOT_A_COLOUR = (s: string) => `"${s.length > 40 ? `${s.slice(0, 40)}...` : s}" is not a colour. Use a hex code like #1b1a17, rgb(), hsl(), oklch() or a CSS colour name.`;

/** WCAG 2 relative luminance of an opaque sRGB colour. */
export function luminance(c: Rgba): number {
  const lin = (v: number) => { const x = byte(v) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** Composite a (possibly translucent) colour over an opaque background. */
export function over(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
}
