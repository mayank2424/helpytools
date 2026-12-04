/** CSV studio: look into a table, filter and clean it, and export what is left. Rows are string[][] with a header row first. */
export type Op = 'contains' | 'equals' | 'not' | 'starts' | 'gt' | 'lt' | 'empty' | 'filled';
export interface Rule { col: number; op: Op; value: string }
export const OPS: { value: Op; label: string }[] = [
  { value: 'contains', label: 'contains' }, { value: 'equals', label: 'is exactly' }, { value: 'not', label: 'is not' }, { value: 'starts', label: 'starts with' },
  { value: 'gt', label: 'is more than' }, { value: 'lt', label: 'is less than' }, { value: 'empty', label: 'is empty' }, { value: 'filled', label: 'is filled' },
];

/** A number from a cell: "1,204", "12.5%", " -3 " all count; anything else is not a number. */
export function num(cell: string): number | null {
  const t = (cell ?? '').trim().replace(/%$/, '').replace(/,(?=\d{3}\b)/g, '');
  if (!t || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return Number(t);
}

const low = (s: string) => (s ?? '').trim().toLowerCase();

function passes(cell: string, r: Rule): boolean {
  const c = low(cell), v = low(r.value);
  switch (r.op) {
    case 'contains': return c.includes(v);
    case 'equals': return c === v;
    case 'not': return c !== v;
    case 'starts': return c.startsWith(v);
    case 'empty': return c === '';
    case 'filled': return c !== '';
    case 'gt': case 'lt': { const a = num(cell), b = num(r.value); return a !== null && b !== null && (r.op === 'gt' ? a > b : a < b); }
  }
}

/** Keep the header and the rows that match the search (any cell) and every rule. */
export function filterRows(rows: string[][], query: string, rules: Rule[]): string[][] {
  if (!rows.length) return [];
  const q = low(query);
  const live = rules.filter((r) => r.op === 'empty' || r.op === 'filled' || r.value.trim() !== '');
  return [rows[0], ...rows.slice(1).filter((row) => (!q || row.some((c) => low(c).includes(q))) && live.every((r) => passes(row[r.col] ?? '', r)))];
}

export const trimCells = (rows: string[][]) => rows.map((r) => r.map((c) => (c ?? '').trim().replace(/\s+/g, ' ')));
export const dropEmptyRows = (rows: string[][]) => rows.filter((r, i) => i === 0 || r.some((c) => (c ?? '').trim() !== ''));
export const pickColumns = (rows: string[][], cols: number[]) => rows.map((r) => cols.map((c) => r[c] ?? ''));

/** Remove repeated rows, keeping the first. With `cols`, rows count as the same when those columns match. */
export function dedupe(rows: string[][], cols?: number[]): { rows: string[][]; removed: number } {
  if (!rows.length) return { rows: [], removed: 0 };
  const seen = new Set<string>();
  const out = [rows[0]];
  for (const r of rows.slice(1)) {
    const key = JSON.stringify((cols && cols.length ? cols.map((c) => r[c] ?? '') : r).map(low));
    if (seen.has(key)) continue;
    seen.add(key); out.push(r);
  }
  return { rows: out, removed: rows.length - out.length };
}

export interface ColumnProfile { name: string; filled: number; empty: number; unique: number; numeric: boolean; min?: number; max?: number; sum?: number; mean?: number; top: [string, number][] }

/** What is in each column: how full it is, how many different values, number range and the most common values. */
export function profile(rows: string[][]): ColumnProfile[] {
  if (!rows.length) return [];
  const body = rows.slice(1);
  return rows[0].map((name, c) => {
    const counts = new Map<string, number>();
    let filled = 0, nums = 0, min = Infinity, max = -Infinity, sum = 0;
    for (const r of body) {
      const v = (r[c] ?? '').trim();
      if (!v) continue;
      filled++;
      counts.set(v, (counts.get(v) || 0) + 1);
      const n = num(v);
      if (n !== null) { nums++; sum += n; if (n < min) min = n; if (n > max) max = n; }
    }
    const numeric = filled > 0 && nums === filled;
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
    return { name: name || `Column ${c + 1}`, filled, empty: body.length - filled, unique: counts.size, numeric, top, ...(numeric ? { min, max, sum, mean: sum / filled } : {}) };
  });
}

/** Rows as a list of records keyed by the header. Number columns become numbers. */
export function toRecords(rows: string[][]): Record<string, string | number>[] {
  if (rows.length < 2) return [];
  const p = profile(rows);
  const keys = rows[0].map((h, i) => (h || `column_${i + 1}`).trim());
  return rows.slice(1).map((r) => Object.fromEntries(keys.map((k, i) => [k, p[i].numeric && (r[i] ?? '').trim() !== '' ? (num(r[i]) as number) : r[i] ?? ''])));
}

export function toMarkdown(rows: string[][]): string {
  if (!rows.length) return '';
  const esc = (c: string) => (c ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  const line = (r: string[]) => `| ${r.map(esc).join(' | ')} |`;
  return [line(rows[0]), `| ${rows[0].map(() => '---').join(' | ')} |`, ...rows.slice(1).map(line)].join('\n');
}
