/** Parsing pasted tables (CSV, TSV, Markdown) for the table generator. Pure functions, no DOM. */
import type { Align } from '../html-to-markdown/logic';
import { parseCsv, detectDelimiter } from '../csv-editor/logic';

export interface TableData { rows: string[][]; align: Align[] }

/** Split a Markdown table row into cells, honouring escaped pipes. */
export function splitMdRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue; }
    if (s[i] === '|') { cells.push(cur.trim()); cur = ''; continue; }
    cur += s[i];
  }
  cells.push(cur.trim());
  return cells;
}

const SEP = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;

export function isMarkdownTable(text: string): boolean {
  const lines = text.trim().split(/\r?\n/);
  return lines.length >= 2 && lines[0].includes('|') && SEP.test(lines[1]);
}

export function parseMarkdownTable(text: string): TableData {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim());
  const header = splitMdRow(lines[0]);
  const align: Align[] = splitMdRow(lines[1]).map((c) => {
    const l = c.startsWith(':');
    const r = c.endsWith(':');
    return l && r ? 'center' : r ? 'right' : l ? 'left' : null;
  });
  const rows = [header, ...lines.slice(2).map(splitMdRow)];
  return { rows, align };
}

/** Read pasted text as a Markdown table, or as TSV (from a spreadsheet) or CSV. */
export function parsePasted(text: string): TableData {
  if (isMarkdownTable(text)) return parseMarkdownTable(text);
  const delim = detectDelimiter(text);
  const rows = parseCsv(text, delim).filter((r) => r.some((c) => c.trim() !== ''));
  return { rows, align: [] };
}
