/** .env parsing (dotenv style) and a key by key comparison. */

export interface EnvEntry { value: string; line: number }
export interface EnvParse { entries: Map<string, EnvEntry>; errors: { line: number; message: string }[]; duplicates: string[] }

const KEY = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

export function parseEnv(text: string): EnvParse {
  const entries = new Map<string, EnvEntry>();
  const errors: { line: number; message: string }[] = [];
  const duplicates: string[] = [];
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    let line = lines[i].replace(/^\uFEFF/, '');
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    line = line.replace(/^\s*export\s+/, '').replace(/^\s+/, '');
    const eq = line.indexOf('=');
    if (eq < 0) { errors.push({ line: lineNo, message: `Line ${lineNo}: expected KEY=value, found "${t.slice(0, 40)}".` }); continue; }
    const key = line.slice(0, eq).trim();
    if (!KEY.test(key)) { errors.push({ line: lineNo, message: `Line ${lineNo}: "${key.slice(0, 40)}" is not a valid variable name.` }); continue; }
    let rest = line.slice(eq + 1).replace(/^[ \t]+/, '');
    let value: string;
    const q = rest[0];
    if (q === '"' || q === "'" || q === '`') {
      // Quoted: may continue over several lines until the matching quote.
      let buf = rest.slice(1);
      let j = i;
      let close = findClose(buf, q);
      while (close < 0 && j + 1 < lines.length) { j++; buf += `\n${lines[j]}`; close = findClose(buf, q); }
      if (close < 0) { errors.push({ line: lineNo, message: `Line ${lineNo}: the quoted value of ${key} is never closed.` }); i = lines.length; continue; }
      const inner = buf.slice(0, close);
      value = q === '"' ? unescapeDouble(inner) : inner;
      i = j;
      rest = '';
    } else {
      const hash = rest.search(/\s#/);
      value = (hash >= 0 ? rest.slice(0, hash) : rest).trim();
    }
    if (entries.has(key)) duplicates.push(key);
    entries.set(key, { value, line: lineNo });
  }
  return { entries, errors, duplicates };
}

function findClose(s: string, q: string): number {
  for (let k = 0; k < s.length; k++) {
    if (s[k] === '\\' && q === '"') { k++; continue; }
    if (s[k] === q) return k;
  }
  return -1;
}

function unescapeDouble(s: string): string {
  return s.replace(/\\([nrt"\\$])/g, (_, c: string) => ({ n: '\n', r: '\r', t: '\t' } as Record<string, string>)[c] ?? c);
}

export type DiffStatus = 'added' | 'removed' | 'changed' | 'same';
export interface DiffRow { key: string; status: DiffStatus; left?: string; right?: string }

/** Keys in left order, then keys only in right, in right order. */
export function diffEnv(a: Map<string, EnvEntry>, b: Map<string, EnvEntry>): DiffRow[] {
  const rows: DiffRow[] = [];
  for (const [key, e] of a) {
    const r = b.get(key);
    if (!r) rows.push({ key, status: 'removed', left: e.value });
    else rows.push({ key, status: r.value === e.value ? 'same' : 'changed', left: e.value, right: r.value });
  }
  for (const [key, e] of b) if (!a.has(key)) rows.push({ key, status: 'added', right: e.value });
  return rows;
}

export function mask(v: string | undefined): string {
  if (v === undefined) return '';
  if (v === '') return '(empty)';
  return `${'\u2022'.repeat(Math.min(8, Math.max(4, v.length)))} (${v.length} ${v.length === 1 ? 'char' : 'chars'})`;
}

export function counts(rows: DiffRow[]) {
  const c = { added: 0, removed: 0, changed: 0, same: 0 };
  rows.forEach((r) => c[r.status]++);
  return c;
}

const SIGN: Record<DiffStatus, string> = { added: '+', removed: '-', changed: '~', same: ' ' };

/** Plain text report, one key per line. */
export function report(rows: DiffRow[], show: boolean, includeSame = false): string {
  const v = (x: string | undefined) => (show ? JSON.stringify(x ?? '') : mask(x));
  return rows.filter((r) => includeSame || r.status !== 'same').map((r) => {
    if (r.status === 'added') return `+ ${r.key} = ${v(r.right)}`;
    if (r.status === 'removed') return `- ${r.key} = ${v(r.left)}`;
    if (r.status === 'changed') return `~ ${r.key}: ${v(r.left)} -> ${v(r.right)}`;
    return `${SIGN.same} ${r.key}`;
  }).join('\n');
}
