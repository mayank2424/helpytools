/** Turning jsdiff changes into rows for side-by-side and inline views. Pure functions, no DOM. */

export interface Change { value: string; added?: boolean; removed?: boolean; count?: number }

/** A piece of text inside a line: 0 unchanged, 1 added, -1 removed. */
export interface Seg { t: string; k: 0 | 1 | -1 }

export type RowKind = 'same' | 'del' | 'add' | 'mod' | 'skip';
export interface Row {
  kind: RowKind;
  /** Line numbers (1-based) on each side. */
  l?: number;
  r?: number;
  left?: string | Seg[];
  right?: string | Seg[];
  /** For 'skip' rows: how many unchanged lines are hidden. */
  skipped?: number;
}

export function linesOf(value: string): string[] {
  const lines = value.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines.map((l) => l.replace(/\r$/, ''));
}

/**
 * Line rows from a line diff. A run of removed lines followed by added lines is paired row by row
 * as modified lines, and `intra` can mark the changed words inside each pair.
 */
export function buildRows(changes: Change[], intra?: (a: string, b: string) => [Seg[], Seg[]]): Row[] {
  const rows: Row[] = [];
  let l = 1;
  let r = 1;
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i];
    const lines = linesOf(c.value);
    if (c.removed && changes[i + 1]?.added) {
      const added = linesOf(changes[i + 1].value);
      const n = Math.max(lines.length, added.length);
      for (let j = 0; j < n; j++) {
        const a = lines[j];
        const b = added[j];
        if (a !== undefined && b !== undefined) {
          const [left, right] = intra ? intra(a, b) : [a, b];
          rows.push({ kind: 'mod', l: l++, r: r++, left, right });
        } else if (a !== undefined) rows.push({ kind: 'del', l: l++, left: a });
        else rows.push({ kind: 'add', r: r++, right: b });
      }
      i++;
    } else if (c.removed) {
      for (const a of lines) rows.push({ kind: 'del', l: l++, left: a });
    } else if (c.added) {
      for (const b of lines) rows.push({ kind: 'add', r: r++, right: b });
    } else {
      for (const a of lines) rows.push({ kind: 'same', l: l++, r: r++, left: a, right: a });
    }
  }
  return rows;
}

/** Hide long runs of unchanged lines, keeping `context` lines around each change. */
export function collapseRows(rows: Row[], context = 3): Row[] {
  const out: Row[] = [];
  let i = 0;
  while (i < rows.length) {
    if (rows[i].kind !== 'same') { out.push(rows[i++]); continue; }
    let j = i;
    while (j < rows.length && rows[j].kind === 'same') j++;
    const run = j - i;
    const keepHead = i === 0 ? 0 : context;
    const keepTail = j === rows.length ? 0 : context;
    if (run > keepHead + keepTail + 1) {
      out.push(...rows.slice(i, i + keepHead));
      out.push({ kind: 'skip', skipped: run - keepHead - keepTail });
      out.push(...rows.slice(j - keepTail, j));
    } else out.push(...rows.slice(i, j));
    i = j;
  }
  return out;
}

/** Word or character changes as two sides: left keeps removed parts, right keeps added parts. */
export function sides(changes: Change[]): [Seg[], Seg[]] {
  const left: Seg[] = [];
  const right: Seg[] = [];
  for (const c of changes) {
    if (c.added) right.push({ t: c.value, k: 1 });
    else if (c.removed) left.push({ t: c.value, k: -1 });
    else { left.push({ t: c.value, k: 0 }); right.push({ t: c.value, k: 0 }); }
  }
  return [left, right];
}

export interface DiffStats { added: number; removed: number; same: number }

/** Counts of added, removed and unchanged units (lines, words or characters). */
export function countChanges(changes: Change[], unit: 'lines' | 'words' | 'chars'): DiffStats {
  const s: DiffStats = { added: 0, removed: 0, same: 0 };
  for (const c of changes) {
    let n: number;
    if (unit === 'lines') n = linesOf(c.value).length;
    else if (unit === 'words') n = (c.value.match(/[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) || []).length;
    else n = [...c.value].length;
    if (c.added) s.added += n; else if (c.removed) s.removed += n; else s.same += n;
  }
  return s;
}
