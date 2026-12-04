/** Splitting text into speakable chunks. Pure functions, no DOM. */

export interface Chunk { text: string; start: number }

/**
 * Some browsers stop long utterances after about 15 seconds, so text is spoken in chunks of whole
 * sentences, each at most `max` characters. Offsets let word highlighting map back to the full text.
 */
export function chunkText(text: string, max = 220): Chunk[] {
  const out: Chunk[] = [];
  const re = /[^.!?…\n]+(?:[.!?…]+["'”’)]*|\n+|$)\s*/g;
  let m: RegExpExecArray | null;
  let cur = '';
  let curStart = 0;
  const flush = () => { if (cur.trim()) out.push({ text: cur, start: curStart }); cur = ''; };
  while ((m = re.exec(text))) {
    if (!m[0]) { re.lastIndex++; continue; }
    let piece = m[0];
    let pStart = m.index;
    if (cur && cur.length + piece.length > max) flush();
    if (!cur) curStart = pStart;
    // A single sentence longer than max is split at spaces.
    while (piece.length > max) {
      let cut = piece.lastIndexOf(' ', max);
      if (cut < max / 2) cut = max;
      if (cur) flush();
      out.push({ text: piece.slice(0, cut), start: pStart });
      piece = piece.slice(cut); pStart += cut; curStart = pStart;
    }
    if (!cur) curStart = pStart;
    cur += piece;
  }
  flush();
  return out;
}

/** The word around a character offset: [start, end). */
export function wordAt(text: string, index: number, length?: number): [number, number] {
  if (length && length > 0) return [index, index + length];
  let e = index;
  while (e < text.length && /[\p{L}\p{N}'’-]/u.test(text[e])) e++;
  return [index, Math.max(e, index + 1)];
}
