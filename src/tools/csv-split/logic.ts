/** Cut a table into parts of at most `size` data rows. Every part keeps the header row. */
export function splitRows(rows: string[][], size: number): string[][][] {
  if (rows.length < 2 || !(size >= 1)) return [];
  const [head, ...body] = rows;
  const out: string[][][] = [];
  for (let i = 0; i < body.length; i += Math.floor(size)) out.push([head, ...body.slice(i, i + Math.floor(size))]);
  return out;
}

/** Group rows by the value in one column: one part per value, in first seen order. */
export function splitByColumn(rows: string[][], col: number): { value: string; rows: string[][] }[] {
  if (rows.length < 2) return [];
  const groups = new Map<string, string[][]>();
  for (const r of rows.slice(1)) { const v = (r[col] ?? '').trim(); if (!groups.has(v)) groups.set(v, [rows[0]]); groups.get(v)!.push(r); }
  return [...groups.entries()].map(([value, part]) => ({ value, rows: part }));
}

export const safeName = (s: string) => (s.trim().replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'blank');
