/** GitHub Markdown table formatting. Pure functions, no DOM (also used by the table generator). */

export type Align = 'left' | 'center' | 'right' | null;

const width = (s: string) => [...s].length;

/** Format rows (the first is the header) as an aligned GitHub Markdown table. */
export function gfmTableRows(rows: string[][], align: Align[] = [], pretty = true): string[] {
  const cols = Math.max(1, ...rows.map((r) => r.length), align.length);
  const norm = rows.map((r) => Array.from({ length: cols }, (_, i) => (r[i] ?? '').replace(/\r?\n/g, ' ').replace(/(?<!\\)\|/g, '\\|')));
  if (!norm.length) norm.push(Array(cols).fill(''));
  const w = Array.from({ length: cols }, (_, i) => (pretty ? Math.max(3, ...norm.map((r) => width(r[i]))) : 3));
  const pad = (s: string, i: number) => {
    if (!pretty) return s;
    const gap = w[i] - width(s);
    if (align[i] === 'right') return ' '.repeat(gap) + s;
    if (align[i] === 'center') return ' '.repeat(Math.floor(gap / 2)) + s + ' '.repeat(Math.ceil(gap / 2));
    return s + ' '.repeat(gap);
  };
  const line = (r: string[]) => `| ${r.map(pad).join(' | ')} |`;
  const sep = `| ${w.map((n, i) => {
    const a = align[i];
    if (a === 'center') return `:${'-'.repeat(n - 2)}:`;
    if (a === 'right') return `${'-'.repeat(n - 1)}:`;
    if (a === 'left') return `:${'-'.repeat(n - 1)}`;
    return '-'.repeat(n);
  }).join(' | ')} |`;
  return [line(norm[0]), sep, ...norm.slice(1).map(line)];
}
