/** Turn a CSV table into SQL: a CREATE TABLE with guessed column types, and INSERT statements for the rows. */
export type SqlType = 'INTEGER' | 'REAL' | 'TEXT';

const INT = /^[-+]?\d+$/, REAL = /^[-+]?(\d+\.\d*|\.\d+|\d+)([eE][-+]?\d+)?$/;

export function inferType(values: string[]): SqlType {
  const live = values.map((v) => (v ?? '').trim()).filter(Boolean);
  if (!live.length) return 'TEXT';
  // A leading zero (such as a postcode or phone number) means text, so the zero is kept.
  if (live.some((v) => /^[-+]?0\d/.test(v))) return 'TEXT';
  if (live.every((v) => INT.test(v))) return 'INTEGER';
  if (live.every((v) => REAL.test(v))) return 'REAL';
  return 'TEXT';
}

export function sqlName(raw: string, fallback: string): string {
  const s = (raw ?? '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  return !s ? fallback : /^\d/.test(s) ? `_${s}` : s;
}

const quote = (v: string) => `'${v.replace(/'/g, "''")}'`;

export function toSql(rows: string[][], table: string, opts: { create?: boolean; batch?: number } = {}): { sql: string; columns: { name: string; type: SqlType }[]; count: number } {
  if (rows.length < 1) return { sql: '', columns: [], count: 0 };
  const t = sqlName(table, 'my_table');
  const used = new Set<string>();
  const columns = rows[0].map((h, i) => {
    let name = sqlName(h, `column_${i + 1}`);
    while (used.has(name)) name += '_2';
    used.add(name);
    return { name, type: inferType(rows.slice(1).map((r) => r[i] ?? '')) };
  });
  const body = rows.slice(1);
  const cell = (v: string, type: SqlType) => { const s = (v ?? '').trim(); return s === '' ? 'NULL' : type === 'TEXT' ? quote(v) : s.replace(/^\+/, ''); };
  const out: string[] = [];
  if (opts.create !== false) out.push(`CREATE TABLE ${t} (\n${columns.map((c) => `  ${c.name} ${c.type}`).join(',\n')}\n);`);
  const size = Math.max(1, opts.batch ?? 500);
  for (let i = 0; i < body.length; i += size) {
    const values = body.slice(i, i + size).map((r) => `  (${columns.map((c, j) => cell(r[j] ?? '', c.type)).join(', ')})`).join(',\n');
    out.push(`INSERT INTO ${t} (${columns.map((c) => c.name).join(', ')}) VALUES\n${values};`);
  }
  return { sql: out.join('\n\n') + (out.length ? '\n' : ''), columns, count: body.length };
}
