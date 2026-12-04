/** Helpers for the spreadsheet converter. Pure functions, no DOM, no SheetJS. */

export type OutFormat = 'xlsx' | 'xls' | 'ods' | 'csv' | 'tsv' | 'json';

export const FORMATS: { value: OutFormat; label: string; mime: string }[] = [
  { value: 'xlsx', label: 'Excel (.xlsx)', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  { value: 'xls', label: 'Excel 97 (.xls)', mime: 'application/vnd.ms-excel' },
  { value: 'ods', label: 'OpenDocument (.ods)', mime: 'application/vnd.oasis.opendocument.spreadsheet' },
  { value: 'csv', label: 'CSV', mime: 'text/csv' },
  { value: 'tsv', label: 'TSV', mime: 'text/tab-separated-values' },
  { value: 'json', label: 'JSON', mime: 'application/json' },
];

export const isZip = (b: Uint8Array) => b.length > 3 && b[0] === 0x50 && b[1] === 0x4B && (b[2] === 3 || b[2] === 5 || b[2] === 7);
export const isOle = (b: Uint8Array) => b.length > 7 && b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0;

/** Check the first bytes match the extension, so a renamed or broken file gets a clear message. */
export function checkSignature(name: string, b: Uint8Array): string | null {
  const ext = name.toLowerCase().split('.').pop() || '';
  if ((ext === 'xlsx' || ext === 'ods' || ext === 'xlsm') && !isZip(b)) return `${name} is not a valid ${ext === 'ods' ? 'OpenDocument' : 'Excel'} file (it is not the zip package that format uses). It may be damaged or renamed.`;
  if (ext === 'xls' && !isOle(b) && !isZip(b)) {
    const head = new TextDecoder().decode(b.slice(0, 200)).trimStart().toLowerCase();
    if (!head.startsWith('<')) return `${name} is not a valid Excel 97 to 2003 (.xls) file. It may be damaged or renamed.`;
  }
  return null;
}

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

const cell = (v: Json): string | number | boolean => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : v);

/**
 * JSON to sheets: an array of objects (keys become headers), an array of arrays, or an object whose
 * values are such arrays (one sheet each).
 */
export function jsonToTables(text: string): { name: string; rows: (string | number | boolean)[][] }[] {
  let data: Json;
  try { data = JSON.parse(text) as Json; } catch (e) { throw new Error(`This is not valid JSON: ${e instanceof Error ? e.message : String(e)}`); }
  const table = (arr: Json[]): (string | number | boolean)[][] => {
    if (arr.every((x) => Array.isArray(x))) return (arr as Json[][]).map((r) => r.map(cell));
    const keys: string[] = [];
    const seen = new Set<string>();
    for (const o of arr) if (o && typeof o === 'object' && !Array.isArray(o)) for (const k of Object.keys(o)) if (!seen.has(k)) { seen.add(k); keys.push(k); }
    if (!keys.length) return [['value'], ...arr.map((x) => [cell(x)])];
    return [keys, ...arr.map((o) => keys.map((k) => (o && typeof o === 'object' && !Array.isArray(o) ? cell((o as Record<string, Json>)[k]) : '')))];
  };
  if (Array.isArray(data)) return [{ name: 'Sheet1', rows: table(data) }];
  if (data && typeof data === 'object') {
    const entries = Object.entries(data).filter(([, v]) => Array.isArray(v));
    if (entries.length) return entries.map(([k, v]) => ({ name: k.slice(0, 31) || 'Sheet', rows: table(v as Json[]) }));
    return [{ name: 'Sheet1', rows: table([data]) }];
  }
  throw new Error('This JSON holds a single value, not a table. Use an array of objects or an array of arrays.');
}

/** Excel sheet names: at most 31 characters, none of : \\ / ? * [ ]. */
export function safeSheetName(name: string): string {
  return (name.replace(/[:\\/?*[\]]/g, ' ').trim() || 'Sheet').slice(0, 31);
}

export function outName(base: string, sheet: string | null, fmt: OutFormat): string {
  const s = sheet ? `-${sheet.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-|-$/g, '')}` : '';
  return `${base}${s}.${fmt}`;
}
