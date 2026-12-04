/**
 * Page range parsing shared by the PDF tools. Pure logic, no DOM. Page numbers are 1-based.
 * Accepted: "1-3,5,8-" (8 to the end), "-4" (1 to 4), "5-3" (reversed), "last", spaces are ignored.
 */

export interface RangeResult { pages: number[]; error?: string }
export interface GroupResult { groups: number[][]; error?: string }

const pagesWord = (n: number) => `${n} ${n === 1 ? 'page' : 'pages'}`;

function parseToken(tok: string, total: number): number[] | string {
  const t = tok.trim().toLowerCase();
  if (!t) return [];
  const num = (s: string): number | string => {
    if (s === 'last' || s === 'end') return total;
    if (!/^\d+$/.test(s)) return `"${tok.trim()}" is not a page number or range.`;
    const n = Number(s);
    if (n < 1) return 'Page numbers start at 1.';
    if (n > total) return `Page ${n} does not exist. This PDF has ${pagesWord(total)}.`;
    return n;
  };
  const m = /^([^-]*)-([^-]*)$/.exec(t);
  if (!m) {
    const n = num(t);
    return typeof n === 'string' ? n : [n];
  }
  const a = m[1].trim() === '' ? 1 : num(m[1].trim());
  const b = m[2].trim() === '' ? total : num(m[2].trim());
  if (typeof a === 'string') return a;
  if (typeof b === 'string') return b;
  const out: number[] = [];
  if (a <= b) for (let i = a; i <= b; i++) out.push(i);
  else for (let i = a; i >= b; i--) out.push(i);
  return out;
}

/** Parse into groups, one per comma-separated part. Used by split (each part becomes a file). */
export function parseRangeGroups(input: string, total: number): GroupResult {
  const parts = input.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { groups: [], error: 'Enter pages, for example 1-3,5,8-.' };
  const groups: number[][] = [];
  for (const p of parts) {
    const r = parseToken(p, total);
    if (typeof r === 'string') return { groups: [], error: r };
    if (r.length) groups.push(r);
  }
  return { groups };
}

/** Parse into one flat list. With `unique`, duplicates are dropped and the result is sorted. */
export function parseRanges(input: string, total: number, opts: { unique?: boolean } = {}): RangeResult {
  const g = parseRangeGroups(input, total);
  if (g.error) return { pages: [], error: g.error };
  let pages = g.groups.flat();
  if (opts.unique) pages = Array.from(new Set(pages)).sort((a, b) => a - b);
  return { pages };
}

/** Compact a list of page numbers: [1,2,3,5,8,9] -> "1-3,5,8-9". Sorted and de-duplicated. */
export function formatRanges(pages: number[]): string {
  const s = Array.from(new Set(pages)).sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const start = s[i];
    while (i + 1 < s.length && s[i + 1] === s[i] + 1) i++;
    out.push(start === s[i] ? String(start) : `${start}-${s[i]}`);
  }
  return out.join(',');
}

/** Groups of n consecutive pages: everyN(7, 3) -> [[1,2,3],[4,5,6],[7]]. */
export function everyN(total: number, n: number): number[][] {
  const size = Math.max(1, Math.floor(n));
  const out: number[][] = [];
  for (let i = 1; i <= total; i += size) out.push(Array.from({ length: Math.min(size, total - i + 1) }, (_, k) => i + k));
  return out;
}

/** "report.pdf", [3,4,5] -> "report-p3-5.pdf"; single page -> "report-p3.pdf". */
export function partName(base: string, pages: number[]): string {
  if (!pages.length) return `${base}.pdf`;
  const sorted = [...pages];
  const contiguous = sorted.every((p, i) => i === 0 || p === sorted[i - 1] + 1);
  const label = pages.length === 1 ? `${pages[0]}` : contiguous ? `${pages[0]}-${pages[pages.length - 1]}` : `${pages[0]}-etc`;
  return `${base}-p${label}.pdf`;
}
