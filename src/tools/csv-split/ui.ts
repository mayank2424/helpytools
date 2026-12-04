import type { ToolContext } from '../../kit/types';
import { h, field, input, select, button, dropZone, segmented, announce } from '../../kit/dom';
import { readText, makeFile, baseName } from '../../kit/files';
import { parseCsv, detectDelimiter, toCsv, normalize } from '../csv-editor/logic';
import { splitRows, splitByColumn, safeName } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let rows: string[][] = [];
  let name = 'data';
  let mode = 'rows';
  const size = input({ type: 'number', min: '1', value: '1000', inputmode: 'numeric', 'data-sp-size': '' });
  const col = select([], undefined, () => plan());
  const sizeField = field('Rows per file', size);
  const colField = field('Column to split by', col);
  const info = h('p', { class: 'muted', 'aria-live': 'polite', 'data-sp-info': '' });
  const go = button('Split', run, '', { disabled: true });
  const opts = h('div', { class: 'panel stack', hidden: true });
  const parts = () => mode === 'rows' ? splitRows(rows, Number(size.value)).map((r, i) => ({ file: `${name}-part-${i + 1}.csv`, rows: r })) : splitByColumn(rows, Number(col.value)).map((g) => ({ file: `${name}-${safeName(g.value)}.csv`, rows: g.rows }));
  function plan() {
    sizeField.hidden = mode !== 'rows'; colField.hidden = mode !== 'column';
    if (!rows.length) return;
    const p = parts();
    go.disabled = !p.length;
    info.textContent = p.length ? `${(rows.length - 1).toLocaleString('en-US')} rows will become ${p.length} ${p.length === 1 ? 'file' : 'files'}.` : 'Type a number of rows of 1 or more.';
  }
  function run() {
    ctx.reset(); ctx.error(null);
    const p = parts();
    if (p.length > 500) { ctx.error(`That would make ${p.length} files. Choose more rows per file, or a column with fewer different values (500 files at most).`); return; }
    const used = new Map<string, number>();
    const files = p.map((x) => { const n = used.get(x.file) || 0; used.set(x.file, n + 1); return makeFile(toCsv(x.rows), n ? x.file.replace(/\.csv$/, `-${n + 1}.csv`) : x.file, 'text/csv'); });
    ctx.emitResult({ files, summary: `Split into ${files.length} ${files.length === 1 ? 'file' : 'files'}, each with the header row.` });
    announce('Split');
  }
  async function load(f: File) {
    const t = await readText(f);
    const parsed = normalize(parseCsv(t, detectDelimiter(t)));
    if (parsed.length < 2) { ctx.error('That file needs a header row and at least one row of data.'); return; }
    ctx.error(null); ctx.reset();
    rows = parsed; name = baseName(f.name) || 'data';
    col.replaceChildren(...rows[0].map((c, i) => h('option', { value: String(i) }, c || `Column ${i + 1}`)));
    opts.hidden = false; plan();
  }
  size.addEventListener('input', plan);
  const seg = segmented('Split by', [{ value: 'rows', label: 'Number of rows' }, { value: 'column', label: 'Values in a column' }], mode, (v) => { mode = v; plan(); });
  opts.append(seg, sizeField, colField, info, h('div', { class: 'row' }, go));
  root.append(dropZone({ accept: ctx.meta.accepts, label: 'Drop a CSV or TSV file to split', onFiles: ([f]) => void load(f), onReject: (bad) => ctx.error(`${bad[0].name} is not a CSV or TSV file.`) }), opts);
  if (ctx.initialFiles[0]) void load(ctx.initialFiles[0]);
  plan();
}
