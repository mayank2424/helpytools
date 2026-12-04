/** Removing duplicate lines. Pure functions, no DOM. */

export interface DedupeOptions {
  caseInsensitive?: boolean;
  /** Ignore spaces at the start and end of lines when comparing. */
  ignoreEdges?: boolean;
  /** Treat runs of spaces and tabs inside a line as one space when comparing. */
  collapseSpaces?: boolean;
  removeEmpty?: boolean;
  keep?: 'first' | 'last';
}

export interface DedupeResult { lines: string[]; removed: number; emptyRemoved: number; duplicates: { line: string; count: number }[] }

export function dedupeLines(text: string, o: DedupeOptions = {}): DedupeResult {
  const lines = text.split(/\r\n|\r|\n/);
  const trailing = lines.length > 1 && lines[lines.length - 1] === '';
  if (trailing) lines.pop();
  const key = (l: string) => {
    let k = l;
    if (o.ignoreEdges) k = k.trim();
    if (o.collapseSpaces) k = k.replace(/[ \t\u00A0]+/g, ' ');
    if (o.caseInsensitive) k = k.toLocaleLowerCase();
    return k;
  };
  const counts = new Map<string, { line: string; count: number }>();
  for (const l of lines) {
    if (o.removeEmpty && !l.trim()) continue;
    const k = key(l);
    const c = counts.get(k);
    if (c) c.count++; else counts.set(k, { line: l, count: 1 });
  }
  const seen = new Set<string>();
  const out: string[] = [];
  let removed = 0;
  let emptyRemoved = 0;
  const order = o.keep === 'last' ? [...lines].reverse() : lines;
  for (const l of order) {
    if (o.removeEmpty && !l.trim()) { emptyRemoved++; continue; }
    const k = key(l);
    if (seen.has(k)) { removed++; continue; }
    seen.add(k);
    out.push(l);
  }
  if (o.keep === 'last') out.reverse();
  const duplicates = Array.from(counts.values()).filter((c) => c.count > 1).sort((a, b) => b.count - a.count);
  return { lines: out, removed, emptyRemoved, duplicates };
}
