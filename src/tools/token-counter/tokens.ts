/** Pure token helpers (no DOM). */

export interface Piece { text: string; n: number }

/**
 * Turn token ids into readable pieces. Byte-level tokenizers split some characters (emoji, CJK) across tokens,
 * so ids are grouped until they decode to whole characters. `n` is how many tokens a piece holds.
 */
export function groupPieces(ids: number[], decode: (ids: number[]) => string): Piece[] {
  const out: Piece[] = [];
  let buf: number[] = [];
  for (const id of ids) {
    buf.push(id);
    const s = decode(buf);
    if (!s.endsWith('�') || buf.length >= 4) { out.push({ text: s, n: buf.length }); buf = []; }
  }
  if (buf.length) out.push({ text: decode(buf), n: buf.length });
  return out;
}

/** About 4 characters per token for English prose. Always shown as an estimate. */
export const estimate = (text: string) => (text ? Math.ceil(text.length / 4) : 0);

/** Words: runs of letters, digits, apostrophes or hyphens (any script). */
export function countWords(text: string): number {
  const m = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu);
  return m ? m.length : 0;
}

/** Characters as people count them (code points, so an emoji is one). */
export const countChars = (text: string) => [...text].length;

export const countLines = (text: string) => (text ? text.split(/\r\n|\r|\n/).length : 0);

/** Thousands separators, en-US. */
export const num = (n: number) => n.toLocaleString('en-US');
