/** CSV and TSV parsing, writing and sorting (RFC 4180 style). Pure functions, no DOM. */

export const DELIMITERS = [',', ';', '\t', '|'] as const;
export type Delimiter = (typeof DELIMITERS)[number];

/** Parse delimited text. Quoted fields may contain delimiters, doubled quotes and line breaks. */
export function parseCsv(text: string, delim: string = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let i = 0;
  const n = text.length;
  let quoted = false;
  if (text.charCodeAt(0) === 0xFEFF) i = 1;
  while (i < n) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        quoted = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"' && field === '') { quoted = true; i++; continue; }
    if (c === delim) { row.push(field); field = ''; i++; continue; }
    if (c === '\n' || c === '\r') {
      row.push(field); rows.push(row); row = []; field = '';
      if (c === '\r' && text[i + 1] === '\n') i++;
      i++; continue;
    }
    field += c; i++;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** Pick the delimiter that splits the first lines into the most consistent number of columns. */
export function detectDelimiter(text: string): Delimiter {
  const sample = text.slice(0, 20000);
  const lines = sample.split(/\r?\n/).filter((l) => l.trim()).slice(0, 20);
  let best: Delimiter = ',';
  let bestScore = -1;
  for (const d of DELIMITERS) {
    const counts = parseCsv(lines.join('\n'), d).map((r) => r.length);
    if (!counts.length) continue;
    const first = counts[0];
    if (first < 2) continue;
    const consistent = counts.filter((c) => c === first).length / counts.length;
    const score = consistent * 100 + Math.min(first, 50);
    if (score > bestScore) { bestScore = score; best = d; }
  }
  return best;
}

function needsQuote(s: string, delim: string): boolean {
  return s.includes(delim) || s.includes('"') || s.includes('\n') || s.includes('\r') || /^\s|\s$/.test(s);
}

export function toCsv(rows: string[][], delim: string = ',', eol = '\r\n'): string {
  return rows.map((r) => r.map((c) => (needsQuote(c ?? '', delim) ? `"${(c ?? '').replace(/"/g, '""')}"` : c ?? '')).join(delim)).join(eol) + (rows.length ? eol : '');
}

/** Make every row as wide as the widest. */
export function normalize(rows: string[][]): string[][] {
  const w = Math.max(0, ...rows.map((r) => r.length));
  return rows.map((r) => (r.length === w ? r : [...r, ...Array(w - r.length).fill('')]));
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const NUM = /^\s*[-+]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?\s*%?\s*$/;

/** Compare cells: numbers by value, empty cells last, everything else in natural order. */
export function compareCells(a: string, b: string): number {
  const ea = a.trim() === '';
  const eb = b.trim() === '';
  if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1;
  if (NUM.test(a) && NUM.test(b) && /\d/.test(a) && /\d/.test(b)) {
    const na = parseFloat(a.replace(/[,%\s]/g, ''));
    const nb = parseFloat(b.replace(/[,%\s]/g, ''));
    if (na !== nb) return na - nb;
  }
  return collator.compare(a, b);
}

/** Row indexes sorted by a column (stable). */
export function sortOrder(rows: string[][], col: number, dir: 1 | -1): number[] {
  const idx = rows.map((_, i) => i);
  return idx.sort((x, y) => {
    const a = rows[x][col] ?? '';
    const b = rows[y][col] ?? '';
    const ea = a.trim() === '';
    const eb = b.trim() === '';
    if (ea !== eb) return ea ? 1 : -1; // empty cells stay last either way
    return compareCells(a, b) * dir || x - y;
  });
}

/** Spreadsheet-style column name: 0 -> A, 26 -> AA. */
export function colName(i: number): string {
  let s = '';
  let n = i + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
