/** Prompt template filler logic (no DOM): read rows from CSV, JSON or JSONL and fill a template per row. */
import { parseCsv, detectDelimiter } from '../csv-editor/logic';
import { extractVars, fill } from '../prompt-builder/logic';

export type Row = Record<string, string>;
export interface Rows { columns: string[]; rows: Row[]; kind: 'csv' | 'json' | 'jsonl' }

const str = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));

/** Parse rows. Throws an Error with a plain sentence when the data cannot be read. */
export function parseRows(text: string): Rows {
  const t = text.replace(/^﻿/, '').trim();
  if (!t) throw new Error('There are no rows yet. Paste CSV with a header line, a JSON array of objects, or JSON Lines.');
  if (t.startsWith('[') || (t.startsWith('{') && !/\}\s*\n\s*\{/.test(t))) {
    let data: unknown;
    try { data = JSON.parse(t); } catch (e) { throw new Error(`The JSON could not be read: ${(e as Error).message}.`); }
    const list = Array.isArray(data) ? data : [data];
    if (!list.length) throw new Error('The JSON array is empty.');
    if (!list.every((r) => r && typeof r === 'object' && !Array.isArray(r))) throw new Error('Each JSON item must be an object like {"name": "Asha"}.');
    return withColumns(list.map((r) => Object.fromEntries(Object.entries(r as object).map(([k, v]) => [k, str(v)]))), 'json');
  }
  if (t.startsWith('{')) {
    const rows: Row[] = [];
    t.split(/\r?\n/).forEach((line, i) => {
      if (!line.trim()) return;
      let o: unknown;
      try { o = JSON.parse(line); } catch { throw new Error(`Line ${i + 1} is not valid JSON.`); }
      if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error(`Line ${i + 1} must be a JSON object.`);
      rows.push(Object.fromEntries(Object.entries(o as object).map(([k, v]) => [k, str(v)])));
    });
    return withColumns(rows, 'jsonl');
  }
  const grid = parseCsv(t, detectDelimiter(t));
  if (grid.length < 2) throw new Error('The CSV needs a header line with column names and at least one row.');
  const head = grid[0].map((x) => x.trim());
  if (head.some((x) => !x)) throw new Error('Every CSV column needs a name in the header line.');
  const rows = grid.slice(1).filter((r) => r.some((c) => c.trim() !== '')).map((r) => Object.fromEntries(head.map((x, i) => [x, r[i] ?? ''])));
  return { columns: head, rows, kind: 'csv' };
}

function withColumns(rows: Row[], kind: Rows['kind']): Rows {
  const columns: string[] = [];
  for (const r of rows) for (const k of Object.keys(r)) if (!columns.includes(k)) columns.push(k);
  return { columns, rows, kind };
}

export interface FillReport { prompts: string[]; vars: string[]; missingColumns: string[]; unusedColumns: string[]; emptyCells: number }

export function fillAll(template: string, data: Rows): FillReport {
  const vars = extractVars(template);
  const prompts = data.rows.map((r) => fill(template, Object.fromEntries(vars.filter((v) => v in r).map((v) => [v, r[v]]))));
  let emptyCells = 0;
  for (const r of data.rows) for (const v of vars) if (v in r && r[v] === '') emptyCells++;
  return { prompts, vars, missingColumns: vars.filter((v) => !data.columns.includes(v)), unusedColumns: data.columns.filter((c) => !vars.includes(c)), emptyCells };
}

/** JSONL with one {"id", "prompt"} object per row. `idColumn` picks the id; otherwise row numbers from 1. */
export function toJsonl(prompts: string[], rows: Row[], idColumn = ''): string {
  return prompts.map((p, i) => JSON.stringify({ id: idColumn && rows[i]?.[idColumn] ? rows[i][idColumn] : String(i + 1), prompt: p })).join('\n') + '\n';
}

/** Plain text, prompts separated by a line. */
export function toTxt(prompts: string[], separator = '-----'): string {
  return prompts.join(`\n${separator}\n`) + '\n';
}

/** File names for the ZIP: prompt-001.txt and so on. */
export const zipName = (i: number, total: number) => `prompt-${String(i + 1).padStart(Math.max(3, String(total).length), '0')}.txt`;
