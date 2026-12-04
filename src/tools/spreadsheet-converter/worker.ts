import { expose } from '../../kit/worker-side';
import * as XLSX from 'xlsx';
import { parseCsv, detectDelimiter } from '../csv-editor/logic';
import { checkSignature, jsonToTables, safeSheetName, outName, FORMATS, type OutFormat } from './logic';

export interface SheetFile { name: string; buf: ArrayBuffer }
export type SheetIn =
  | { op: 'inspect'; file: SheetFile }
  | { op: 'convert'; files: SheetFile[]; to: OutFormat; sheet: string };
export interface Inspect { sheets: { name: string; rows: number; cols: number }[]; preview: string[][] }
export interface Converted { name: string; buf: ArrayBuffer; type: string; rows: number; from: string }

function readBook(f: SheetFile): XLSX.WorkBook {
  const bytes = new Uint8Array(f.buf);
  const ext = f.name.toLowerCase().split('.').pop() || '';
  const bad = checkSignature(f.name, bytes);
  if (bad) throw new Error(bad);
  if (ext === 'json') {
    const wb = XLSX.utils.book_new();
    for (const t of jsonToTables(new TextDecoder().decode(bytes))) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(t.rows), safeSheetName(t.name));
    return wb;
  }
  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    const text = new TextDecoder().decode(bytes);
    if (text.includes('\u0000')) throw new Error(`${f.name} is not a text file, so it cannot be read as ${ext.toUpperCase()}.`);
    const d = ext === 'tsv' ? '\t' : detectDelimiter(text);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(parseCsv(text, d)), 'Sheet1');
    return wb;
  }
  try {
    return XLSX.read(bytes, { type: 'array', cellDates: true, dense: true });
  } catch (e) {
    throw new Error(`${f.name} could not be opened as a spreadsheet: ${e instanceof Error ? e.message : String(e)}`);
  }
}

function dims(ws: XLSX.WorkSheet) {
  if (!ws['!ref']) return { rows: 0, cols: 0 };
  const r = XLSX.utils.decode_range(ws['!ref']);
  return { rows: r.e.r - r.s.r + 1, cols: r.e.c - r.s.c + 1 };
}

expose<SheetIn, Inspect | Converted[]>((inp, progress) => {
  if (inp.op === 'inspect') {
    const wb = readBook(inp.file);
    const first = wb.Sheets[wb.SheetNames[0]];
    const preview = first ? (XLSX.utils.sheet_to_json<string[]>(first, { header: 1, raw: false, defval: '', blankrows: false }) as string[][]).slice(0, 8).map((r) => r.slice(0, 8).map(String)) : [];
    return { sheets: wb.SheetNames.map((n) => ({ name: n, ...dims(wb.Sheets[n]) })), preview };
  }
  const out: Converted[] = [];
  const fmt = FORMATS.find((f) => f.value === inp.to)!;
  inp.files.forEach((f, i) => {
    progress(i / inp.files.length, `Converting ${f.name}`);
    const wb = readBook(f);
    const base = f.name.replace(/\.[^.]+$/, '');
    const pick = inp.sheet === '__all__' ? wb.SheetNames : [wb.SheetNames.includes(inp.sheet) ? inp.sheet : wb.SheetNames[0]];
    if (!pick.length || !pick[0]) throw new Error(`${f.name} has no sheets.`);
    const rowsOf = (n: string) => dims(wb.Sheets[n]).rows;
    if (inp.to === 'xlsx' || inp.to === 'xls' || inp.to === 'ods') {
      const nb = XLSX.utils.book_new();
      for (const n of pick) XLSX.utils.book_append_sheet(nb, wb.Sheets[n], safeSheetName(n));
      const bookType = inp.to === 'xls' ? 'biff8' : inp.to;
      const data = XLSX.write(nb, { bookType, type: 'array', compression: true }) as ArrayBuffer;
      out.push({ name: `${base}.${inp.to}`, buf: data, type: fmt.mime, rows: pick.reduce((s, n) => s + rowsOf(n), 0), from: f.name });
    } else {
      for (const n of pick) {
        const ws = wb.Sheets[n];
        let text: string;
        if (inp.to === 'json') text = JSON.stringify(XLSX.utils.sheet_to_json(ws, { defval: '', raw: true }), null, 2) + '\n';
        else text = XLSX.utils.sheet_to_csv(ws, { FS: inp.to === 'tsv' ? '\t' : ',', RS: '\n', blankrows: false });
        const buf = new TextEncoder().encode(text).buffer as ArrayBuffer;
        out.push({ name: outName(base, pick.length > 1 ? n : null, inp.to), buf, type: fmt.mime, rows: rowsOf(n), from: f.name });
      }
    }
  });
  progress(1);
  return out;
}, (r) => (Array.isArray(r) ? r.map((c) => c.buf) : []));
