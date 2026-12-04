/** Pure layout helpers for Markdown to PDF: inline runs, line breaking, table columns. No DOM, no pdf-lib. */

export interface Style { bold?: boolean; italic?: boolean; mono?: boolean; strike?: boolean; link?: string; muted?: boolean }
export interface Piece { text: string; style: Style; br?: boolean }

interface InlineToken { type: string; raw?: string; text?: string; href?: string; tokens?: InlineToken[] }

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|#39);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (k === 'amp') return '&';
    if (k === 'lt') return '<';
    if (k === 'gt') return '>';
    if (k === 'quot') return '"';
    if (k === 'apos' || k === '#39') return "'";
    if (k === 'nbsp') return '\u00A0';
    const n = k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
  });
}

/** Flatten marked inline tokens into styled pieces. Images inside text become their alt text. */
export function flattenInline(tokens: InlineToken[] | undefined, style: Style = {}, out: Piece[] = []): Piece[] {
  for (const t of tokens || []) {
    switch (t.type) {
      case 'strong': flattenInline(t.tokens, { ...style, bold: true }, out); break;
      case 'em': flattenInline(t.tokens, { ...style, italic: true }, out); break;
      case 'del': flattenInline(t.tokens, { ...style, strike: true }, out); break;
      case 'codespan': out.push({ text: decodeEntities(t.text || ''), style: { ...style, mono: true } }); break;
      case 'link': flattenInline(t.tokens, { ...style, link: t.href }, out); break;
      case 'image': out.push({ text: `[${t.text || 'image'}]`, style: { ...style, italic: true, muted: true } }); break;
      case 'br': out.push({ text: '', style, br: true }); break;
      case 'html': {
        if (/^<br\s*\/?>$/i.test((t.raw || '').trim())) out.push({ text: '', style, br: true });
        break;
      }
      case 'checkbox': break;
      case 'text':
        if (t.tokens && t.tokens.length) flattenInline(t.tokens, style, out);
        else out.push({ text: decodeEntities(t.text || ''), style });
        break;
      case 'escape':
      default:
        out.push({ text: decodeEntities(t.text ?? t.raw ?? ''), style });
    }
  }
  return out;
}

export interface Word { parts: Piece[]; width: number; spaceBefore: boolean }
export interface LineOut { parts: { text: string; style: Style; x: number; width: number }[]; width: number }

/**
 * Greedy line breaking. `measure` returns the width of text in a style. Words longer than the line are
 * broken between characters. Soft line breaks inside paragraphs become spaces.
 */
export function breakLines(pieces: Piece[], avail: number, measure: (text: string, style: Style) => number): LineOut[] {
  // Build words: maximal runs without whitespace, possibly spanning styles.
  type Tok = { kind: 'word'; parts: Piece[] } | { kind: 'space' } | { kind: 'br' };
  const toks: Tok[] = [];
  let cur: Piece[] | null = null;
  for (const p of pieces) {
    if (p.br) { cur = null; toks.push({ kind: 'br' }); continue; }
    const bits = p.text.replace(/\r?\n/g, ' ').split(/([ \t]+)/);
    for (const b of bits) {
      if (!b) continue;
      if (/^[ \t]+$/.test(b)) { cur = null; toks.push({ kind: 'space' }); continue; }
      if (!cur) { cur = []; toks.push({ kind: 'word', parts: cur }); }
      cur.push({ text: b, style: p.style });
    }
  }
  const lines: LineOut[] = [];
  let line: LineOut = { parts: [], width: 0 };
  let pendingSpace = false;
  const spaceW = (s: Style) => measure(' ', s);
  const push = () => { lines.push(line); line = { parts: [], width: 0 }; pendingSpace = false; };
  const place = (text: string, style: Style, w: number) => {
    const last = line.parts[line.parts.length - 1];
    if (last && last.style === style && last.x + last.width === line.width) { last.text += text; last.width += w; }
    else line.parts.push({ text, style, x: line.width, width: w });
    line.width += w;
  };
  for (const t of toks) {
    if (t.kind === 'br') { push(); continue; }
    if (t.kind === 'space') { if (line.parts.length) pendingSpace = true; continue; }
    const widths = t.parts.map((p) => measure(p.text, p.style));
    const ww = widths.reduce((a, b) => a + b, 0);
    const sw = pendingSpace ? spaceW(t.parts[0].style) : 0;
    if (line.parts.length && line.width + sw + ww > avail) push();
    else if (pendingSpace && line.parts.length) place(' ', t.parts[0].style, sw);
    pendingSpace = false;
    if (ww <= avail || !line.parts.length && ww <= avail) { t.parts.forEach((p, i) => place(p.text, p.style, widths[i])); continue; }
    // Too long for any line: break between characters.
    for (const p of t.parts) {
      for (const ch of Array.from(p.text)) {
        const cw = measure(ch, p.style);
        if (line.width + cw > avail && line.parts.length) push();
        place(ch, p.style, cw);
      }
    }
  }
  if (line.parts.length || !lines.length) lines.push(line);
  return lines;
}

/** Column widths for a table: natural widths when they fit, else share the space by need, never below the minimum. */
export function columnWidths(natural: number[], minimum: number[], avail: number): number[] {
  const nat = natural.reduce((a, b) => a + b, 0);
  if (nat <= avail) {
    // Spread spare room evenly so the table spans the page, like most Markdown renderers.
    const extra = (avail - nat) / natural.length;
    return natural.map((n) => n + extra);
  }
  const min = minimum.map((m, i) => Math.min(m, natural[i]));
  const minSum = min.reduce((a, b) => a + b, 0);
  if (minSum >= avail) return min.map((m) => (m / minSum) * avail);
  const need = natural.map((n, i) => n - min[i]);
  const needSum = need.reduce((a, b) => a + b, 0) || 1;
  const spare = avail - minSum;
  return min.map((m, i) => m + (need[i] / needSum) * spare);
}

export function parseDataUrl(url: string): { mime: string; bytes: Uint8Array } | null {
  const m = url.match(/^data:([^;,]+)(;base64)?,(.*)$/s);
  if (!m) return null;
  try {
    const bytes = m[2] ? Uint8Array.from(atob(m[3].replace(/\s+/g, '')), (c) => c.charCodeAt(0)) : new TextEncoder().encode(decodeURIComponent(m[3]));
    return { mime: m[1].toLowerCase(), bytes };
  } catch { return null; }
}

export const PAGE_SIZES = { a4: [595.28, 841.89] as const, letter: [612, 792] as const };
