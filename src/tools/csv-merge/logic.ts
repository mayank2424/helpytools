/** Stack CSV files into one table. Columns are matched by header name; a column missing from a file is left blank. */
export function mergeTables(tables: string[][][], opts: { source?: string[] } = {}): { rows: string[][]; columns: number; added: number } {
  const live = tables.map((t, i) => ({ t, i })).filter((x) => x.t.length);
  const headers: string[] = [];
  const key = (h: string) => h.trim().toLowerCase();
  const index = new Map<string, number>();
  for (const { t } of live) for (const h of t[0]) { const k = key(h); if (!index.has(k)) { index.set(k, headers.length); headers.push(h.trim()); } }
  const withSource = !!opts.source;
  const out: string[][] = [withSource ? [...headers, 'source'] : [...headers]];
  for (const { t, i } of live) {
    const map = t[0].map((h) => index.get(key(h))!);
    for (const r of t.slice(1)) {
      const row = Array(headers.length).fill('');
      r.forEach((c, j) => { if (map[j] !== undefined) row[map[j]] = c; });
      if (withSource) row.push(opts.source![i] || '');
      out.push(row);
    }
  }
  return { rows: out, columns: headers.length, added: out.length - 1 };
}
