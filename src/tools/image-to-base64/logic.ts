/** Base64 and data URL conversions for images. Pure. */
import { sniff, FORMAT_INFO } from '../convert-image/formats';

export function bytesToBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

export function base64ToBytes(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function snippets(dataUrl: string, alt: string) {
  const esc = alt.replace(/"/g, '&quot;');
  return {
    dataUrl,
    base64: dataUrl.slice(dataUrl.indexOf(',') + 1),
    css: `background-image: url("${dataUrl}");`,
    html: `<img src="${dataUrl}" alt="${esc}">`,
    markdown: `![${alt.replace(/[[\]]/g, '')}](${dataUrl})`,
  };
}

export type Parsed = { ok: true; bytes: Uint8Array; mime: string; ext: string } | { ok: false; error: string };

/** Accepts a data URL, raw Base64, or either wrapped in CSS url("...") or an <img src="...">. */
export function parseBase64Image(input: string): Parsed {
  let t = input.trim();
  if (!t) return { ok: false, error: 'Paste a data URL or Base64 text.' };
  const inner = /(data:[^"')\s]+)/i.exec(t);
  if (inner) t = inner[1];
  let declared = '';
  const m = /^data:([^;,]*)(;[^,]*)?,(.*)$/is.exec(t);
  if (m) {
    declared = m[1].toLowerCase();
    if (!/;base64/i.test(m[2] || '')) {
      if (declared === 'image/svg+xml') { const bytes = new TextEncoder().encode(decodeURIComponent(m[3])); return { ok: true, bytes, mime: declared, ext: 'svg' }; }
      return { ok: false, error: 'This data URL is not Base64 encoded.' };
    }
    t = m[3];
  }
  t = t.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(t) || t.length < 8) return { ok: false, error: 'That is not valid Base64. It should contain only letters, digits, +, / and = at the end.' };
  while (t.length % 4) t += '=';
  let bytes: Uint8Array;
  try { bytes = base64ToBytes(t); } catch { return { ok: false, error: 'That is not valid Base64.' }; }
  const f = sniff(bytes);
  if (!f) return { ok: false, error: `The Base64 decodes to ${bytes.length} bytes, but they are not an image this tool recognises.` };
  return { ok: true, bytes, mime: FORMAT_INFO[f].mime, ext: FORMAT_INFO[f].ext };
}
