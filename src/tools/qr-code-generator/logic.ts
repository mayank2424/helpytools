/** Checks and option building for the QR code generator. Rendering is done by the qrcode package. */
import { parseColor, toHex, luminance, over, type Rgba } from '../color-converter/logic';
import { contrastRatio, showRatio } from '../contrast-checker/logic';

export type Ecc = 'L' | 'M' | 'Q' | 'H';
export type Mode = 'text' | 'url';

/** Returns the text to encode, or throws a plain sentence. */
export function prepareText(raw: string, mode: Mode): string {
  const t = mode === 'url' ? raw.trim() : raw;
  if (!t.trim()) throw new Error(mode === 'url' ? 'Enter a web address to encode.' : 'Enter some text to encode.');
  if (mode === 'url') {
    const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
    let u: URL;
    try { u = new URL(withScheme); } catch { throw new Error(`"${t}" is not a web address. Enter something like https://example.com.`); }
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) throw new Error(`"${t}" is not a web address. Enter something like https://example.com.`);
    return withScheme;
  }
  return t;
}

/** Colour warnings for scannability. Empty when fine. Throws if a colour does not parse. */
export function colourWarnings(dark: string, light: string): string[] {
  const d = parseColor(dark), l = parseColor(light);
  if (!d) throw new Error(`The foreground "${dark}" is not a colour. Use a hex code like #1b1a17.`);
  if (!l) throw new Error(`The background "${light}" is not a colour. Use a hex code like #ffffff.`);
  const out: string[] = [];
  const white: Rgba = { r: 1, g: 1, b: 1, a: 1 };
  const bg = l.a < 1 ? over(l, white) : l;
  const fg = d.a < 1 ? over(d, bg) : d;
  const ratio = contrastRatio(fg, bg);
  if (ratio < 4) out.push(`Low contrast (${showRatio(ratio)}). Many phone cameras struggle below about 4:1, so test the code before printing it.`);
  if (luminance(fg) > luminance(bg)) out.push('The code is lighter than its background (inverted). Some scanner apps cannot read inverted codes.');
  if (l.a < 1) out.push('The background is transparent, so the code depends on whatever it is placed on.');
  return out;
}

/** qrcode wants #rrggbbaa colours. */
export function qrColour(s: string): string {
  const c = parseColor(s)!;
  const hex = toHex(c);
  return hex.length === 7 ? `${hex}ff` : hex;
}

export function friendlyQrError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/too big/i.test(m)) return 'This is too much data for one QR code at this error correction level. Shorten the text or choose a lower level (L holds the most).';
  return `Could not make the QR code: ${m}`;
}

export function dataUrlToBlob(url: string): Blob {
  const [head, b64] = url.split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] || 'application/octet-stream';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
