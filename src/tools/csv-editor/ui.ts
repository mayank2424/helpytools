import type { ToolContext } from '../../kit/types';
import { h, button, field, input, select, checkbox, dropZone, progress, announce, debounce } from '../../kit/dom';
import { makeFile, renameExt, extOf } from '../../kit/files';
import { downloadFile } from '../../kit/download';
import { runJob } from '../../kit/job';
import { textStyles, looksBinary, acceptList } from '../word-counter/text-ui';
import { toCsv, sortOrder, colName, parseCsv, normalize } from './logic';
import type { ParseIn, ParseOut } from './worker';

const ROW_H = 40;
const HEAD_H = 46;
const NUM_W = 64;
const COL_W = 180;
const DEL_W = 44;
const ACCEPT = ['.csv', '.tsv', '.txt', 'text/csv', 'text/tab-separated-values'];
const MAX_BYTES = 200 * 1024 * 1024;

const SAMPLE = `City,Country,Population,Area (km2),Founded
Tokyo,Japan,"14,094,034",2194,1457
Delhi,India,"16,787,941",1484,1052
Shanghai,China,"24,870,895",6341,751
"São Paulo",Brazil,"11,451,245",1521,1554
Mexico City,Mexico,"9,209,944",1485,1325
Cairo,Egypt,"9,539,673",3085,969
Mumbai,India,"12,442,373",603,1507
Beijing,China,"21,893,095",16411,
Osaka,Japan,"2,752,412",225,
"New York, NY",United States,"8,804,190",778,1624
`;

const CSS = `
.ce__scroll { position: relative; height: min(70vh, 600px); overflow: auto; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); overscroll-behavior: contain; }
.ce__inner { position: relative; }
.ce__head { position: sticky; top: 0; z-index: 2; display: flex; height: ${HEAD_H}px; background: var(--paper-2); border-bottom: 1px solid var(--rule-strong); }
.ce__rows { position: absolute; left: 0; right: 0; }
.ce__row { display: flex; height: ${ROW_H}px; border-bottom: 1px solid var(--rule); }
.ce__row:nth-child(even) { background: color-mix(in srgb, var(--paper-2) 45%, transparent); }
.ce__num { flex: none; width: ${NUM_W}px; display: flex; align-items: center; justify-content: flex-end; padding-right: 8px; font: 400 12px/1 var(--mono); color: var(--muted); position: sticky; left: 0; background: inherit; }
.ce__head .ce__num { background: var(--paper-2); }
.ce__cell { flex: none; width: ${COL_W}px; border-right: 1px solid var(--rule); display: flex; align-items: center; }
.ce__cell input { width: 100%; height: 100%; border: 0; background: transparent; color: var(--ink); font: 400 14px/1 var(--sans); padding: 0 8px; min-width: 0; }
.ce__cell input:focus { outline: 2px solid var(--ink); outline-offset: -2px; background: var(--card); }
.ce__head .ce__cell { gap: 2px; padding-right: 2px; }
.ce__head .ce__cell input { font-weight: 600; }
.ce__del { flex: none; width: ${DEL_W}px; display: flex; align-items: center; justify-content: center; }
.ce__x, .ce__sort { width: 32px; height: 32px; flex: none; border: 0; border-radius: 6px; background: transparent; color: var(--muted); cursor: pointer; font: 500 15px/1 var(--mono); }
.ce__x:hover, .ce__sort:hover { background: var(--paper-2); color: var(--ink); }
.ce__sort[aria-pressed='true'] { color: var(--amber-text); }
.ce__info { font: 400 13px/1.4 var(--mono); color: var(--muted); }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  textStyles(root, CSS);
  let header: string[] = [];
  let data: string[][] = [];
  let order: number[] = [];
  let sortCol = -1;
  let sortDir: 1 | -1 = 1;
  let fileName = 'table.csv';
  let delim = ',';
  let filterText = '';
  let pending = 0;

  const prog = progress();
  const drop = dropZone({
    accept: ACCEPT, label: 'Drop a CSV or TSV file here', hint: 'or click to choose. The table opens on your device; nothing is uploaded.',
    onFiles: (f) => void openFile(f[0]),
    onReject: (bad) => ctx.error(`${bad[0].name} is not a CSV file. This editor opens ${acceptList(ACCEPT)} files. For Excel files use the spreadsheet converter first.`),
  });
  const sample = button('Try an example', () => { load(normalize(parseCsv(SAMPLE, ',')), ',', 'cities.csv'); }, 'ghost', { class: 'btn--sm' });
  const blank = button('Start an empty table', () => load([['Column A', 'Column B', 'Column C'], ['', '', ''], ['', '', '']], ',', 'table.csv'), 'ghost', { class: 'btn--sm' });
  const start = h('div', { class: 'stack' }, drop, h('div', { class: 'tx__bar' }, sample, blank), prog.el);

  const headerBox = checkbox('First row is the header', true, () => {
    if (headerBox.input.checked) { header = data[0] || header; data = data.slice(1); }
    else { data = [header, ...data]; header = header.map((_, i) => `Column ${colName(i)}`); }
    sortCol = -1;
    resetOrder();
  });
  const filter = input({ type: 'search', placeholder: 'Show rows containing', autocomplete: 'off' });
  const delimSel = select([{ value: ',', label: 'Comma (,)' }, { value: ';', label: 'Semicolon (;)' }, { value: '\t', label: 'Tab' }, { value: '|', label: 'Pipe (|)' }], ',');
  const info = h('p', { class: 'ce__info', role: 'status' });
  const scroll = h('div', { class: 'ce__scroll', tabindex: '-1' });
  const inner = h('div', { class: 'ce__inner', role: 'grid', 'aria-label': 'Table' });
  const head = h('div', { class: 'ce__head', role: 'row', 'aria-rowindex': '1' });
  const rowsEl = h('div', { class: 'ce__rows', role: 'rowgroup' });
  inner.append(head, rowsEl);
  scroll.append(inner);

  const addRow = button('Add row', () => {
    data.push(Array(header.length).fill(''));
    order.push(data.length - 1);
    paintInfo(); layout();
    scroll.scrollTop = scroll.scrollHeight;
    requestAnimationFrame(() => focusCell(order.length - 1, 0));
  }, 'ghost', { class: 'btn--sm' });
  const addCol = button('Add column', () => {
    header.push(`Column ${colName(header.length)}`);
    data.forEach((r) => r.push(''));
    paintHead(); layout(); paintInfo();
  }, 'ghost', { class: 'btn--sm' });
  const save = button('Save as CSV', () => exportCsv(), '', { class: 'btn--sm' });
  const close = button('Open another file', () => { editor.hidden = true; start.hidden = false; ctx.reset(); }, 'ghost', { class: 'btn--sm' });
  const editor = h('div', { class: 'stack', hidden: true },
    h('div', { class: 'tx__opts' }, field('Filter rows', filter), headerBox, field('Save with separator', delimSel)),
    h('div', { class: 'tx__bar' }, addRow, addCol, save, close),
    info, scroll,
    h('p', { class: 'muted', style: 'font-size:13px' }, 'Use the arrow keys or Enter to move between rows. Changes stay on your device until you save.'),
  );
  root.append(start, editor);

  async function openFile(f: File) {
    ctx.error(null);
    if (f.size > MAX_BYTES) { ctx.error(`${f.name} is larger than 200 MB, which is more than a browser tab can comfortably edit.`); return; }
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (looksBinary(bytes)) { ctx.error(`${f.name} does not look like a CSV file: it contains binary data. If it is an Excel file, convert it with the spreadsheet converter first.`); return; }
    const text = new TextDecoder().decode(bytes);
    prog.busy('Reading the file');
    try {
      const forced = extOf(f.name) === 'tsv' ? '\t' : 'auto';
      const out = await runJob<ParseOut>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), { text, delimiter: forced } satisfies ParseIn);
      if (!out.rows.length || !out.rows.some((r) => r.some((c) => c.trim()))) { ctx.error(`${f.name} is empty. There are no rows to show.`); return; }
      load(out.rows, out.delimiter, f.name);
    } catch (e) {
      ctx.error(`${f.name} could not be read as CSV: ${e instanceof Error ? e.message : String(e)}`);
    } finally { prog.hide(); }
  }

  function load(rows: string[][], d: string, name: string) {
    fileName = name; delim = d; delimSel.value = d;
    const w = Math.max(1, ...rows.map((r) => r.length));
    rows = rows.map((r) => (r.length < w ? [...r, ...Array(w - r.length).fill('')] : r));
    headerBox.input.checked = true;
    header = rows[0];
    data = rows.slice(1);
    filter.value = ''; filterText = '';
    sortCol = -1;
    start.hidden = true; editor.hidden = false;
    ctx.reset();
    resetOrder();
    const dn = d === '\t' ? 'tab' : d === ',' ? 'comma' : d === ';' ? 'semicolon' : 'pipe';
    announce(`Opened ${name}: ${data.length} rows, ${header.length} columns, ${dn} separated.`);
  }

  function resetOrder() {
    let idx = data.map((_, i) => i);
    if (sortCol >= 0) idx = sortOrder(data, sortCol, sortDir);
    if (filterText) {
      const q = filterText.toLocaleLowerCase();
      idx = idx.filter((i) => data[i].some((c) => c.toLocaleLowerCase().includes(q)));
    }
    order = idx;
    paintHead(); paintInfo(); layout();
  }

  function paintInfo() {
    const shown = order.length === data.length ? `${data.length.toLocaleString('en-US')} rows` : `${order.length.toLocaleString('en-US')} of ${data.length.toLocaleString('en-US')} rows`;
    info.textContent = `${fileName}: ${shown}, ${header.length} columns.`;
  }

  function paintHead() {
    const width = NUM_W + header.length * COL_W + DEL_W;
    inner.style.width = `${width}px`;
    inner.setAttribute('aria-colcount', String(header.length));
    head.style.width = `${width}px`;
    head.replaceChildren(h('div', { class: 'ce__num', role: 'columnheader' }, h('span', { class: 'sr-only' }, 'Row number')),
      ...header.map((name, c) => {
        const inp = h('input', { value: name, 'aria-label': `Column ${colName(c)} name`, 'data-h': String(c) }) as HTMLInputElement;
        inp.addEventListener('input', () => { header[c] = inp.value; });
        const pressed = sortCol === c;
        const arrow = pressed ? (sortDir === 1 ? '↑' : '↓') : '↕';
        return h('div', { class: 'ce__cell', role: 'columnheader', 'aria-sort': pressed ? (sortDir === 1 ? 'ascending' : 'descending') : 'none' }, inp,
          h('button', { type: 'button', class: 'ce__sort', 'aria-pressed': String(pressed), 'aria-label': `Sort by ${name || colName(c)}`, onclick: () => {
            if (sortCol !== c) { sortCol = c; sortDir = 1; } else if (sortDir === 1) sortDir = -1; else sortCol = -1;
            resetOrder();
            announce(sortCol < 0 ? 'Original order.' : `Sorted by ${name || colName(c)}, ${sortDir === 1 ? 'ascending' : 'descending'}.`);
          } }, arrow),
          h('button', { type: 'button', class: 'ce__x', 'aria-label': `Delete column ${name || colName(c)}`, disabled: header.length <= 1, onclick: () => {
            header.splice(c, 1); data.forEach((r) => r.splice(c, 1));
            if (sortCol === c) sortCol = -1; else if (sortCol > c) sortCol--;
            resetOrder();
          } }, '×'));
      }),
      h('div', { class: 'ce__del', role: 'columnheader' }, h('span', { class: 'sr-only' }, 'Delete row')));
  }

  function layout() {
    inner.style.height = `${HEAD_H + order.length * ROW_H}px`;
    inner.setAttribute('aria-rowcount', String(order.length + 1));
    paintRows();
  }

  function paintRows() {
    pending = 0;
    const active = document.activeElement as HTMLElement | null;
    const keep = active && rowsEl.contains(active) ? { r: Number(active.dataset.r), c: Number(active.dataset.c), s: (active as HTMLInputElement).selectionStart, e: (active as HTMLInputElement).selectionEnd } : null;
    const top = Math.max(0, scroll.scrollTop - HEAD_H);
    const first = Math.max(0, Math.floor(top / ROW_H) - 4);
    const count = Math.ceil((scroll.clientHeight || 600) / ROW_H) + 8;
    const last = Math.min(order.length, first + count);
    rowsEl.style.top = `${HEAD_H + first * ROW_H}px`;
    const frag = document.createDocumentFragment();
    for (let v = first; v < last; v++) {
      const di = order[v];
      const row = data[di];
      frag.append(h('div', { class: 'ce__row', role: 'row', 'aria-rowindex': String(v + 2) },
        h('div', { class: 'ce__num', role: 'rowheader' }, String(di + 1)),
        ...row.map((val, c) => {
          const inp = h('input', { value: val, 'aria-label': `${header[c] || colName(c)}, row ${di + 1}`, 'data-r': String(v), 'data-c': String(c) }) as HTMLInputElement;
          inp.addEventListener('input', () => { data[di][c] = inp.value; });
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); focusCell(v + 1, c); }
            else if (e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey)) { e.preventDefault(); focusCell(v - 1, c); }
          });
          return h('div', { class: 'ce__cell', role: 'gridcell' }, inp);
        }),
        h('div', { class: 'ce__del', role: 'gridcell' }, h('button', { type: 'button', class: 'ce__x', 'aria-label': `Delete row ${di + 1}`, onclick: () => deleteRow(di) }, '×')),
      ));
    }
    rowsEl.replaceChildren(frag);
    if (keep) {
      const el = rowsEl.querySelector<HTMLInputElement>(`input[data-r="${keep.r}"][data-c="${keep.c}"]`);
      if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.s, keep.e); } catch { /* ignore */ } }
    }
  }

  function deleteRow(di: number) {
    data.splice(di, 1);
    order = order.filter((i) => i !== di).map((i) => (i > di ? i - 1 : i));
    paintInfo(); layout();
    announce(`Row ${di + 1} deleted.`);
  }

  function focusCell(v: number, c: number) {
    if (v < 0 || v >= order.length) return;
    const y = HEAD_H + v * ROW_H;
    if (y < scroll.scrollTop + HEAD_H) scroll.scrollTop = y - HEAD_H;
    else if (y + ROW_H > scroll.scrollTop + scroll.clientHeight) scroll.scrollTop = y + ROW_H - scroll.clientHeight;
    paintRows();
    rowsEl.querySelector<HTMLInputElement>(`input[data-r="${v}"][data-c="${c}"]`)?.focus({ preventScroll: true });
  }

  scroll.addEventListener('scroll', () => { if (!pending) pending = requestAnimationFrame(paintRows); }, { passive: true });
  filter.addEventListener('input', debounce(() => { filterText = filter.value.trim(); resetOrder(); }, 150));

  function exportCsv() {
    const t0 = performance.now();
    const d = delimSel.value;
    const rows = [header, ...order.map((i) => data[i])];
    const ext = d === '\t' ? 'tsv' : 'csv';
    const out = makeFile(toCsv(rows, d), renameExt(fileName, ext, filterText ? '-filtered' : '-edited'), d === '\t' ? 'text/tab-separated-values' : 'text/csv');
    downloadFile(out);
    ctx.reset();
    ctx.emitResult({ files: [out], summary: `Saved ${order.length.toLocaleString('en-US')} rows and ${header.length} columns.` });
    ctx.statement({
      title: 'CSV saved',
      lines: [
        { label: 'Rows', value: order.length.toLocaleString('en-US') },
        { label: 'Columns', value: String(header.length) },
        { label: 'Separator', value: d === '\t' ? 'tab' : d },
        ...(delim !== d ? [{ label: 'Was', value: delim === '\t' ? 'tab' : delim }] : []),
      ],
      total: { label: 'FILE', value: `${(out.size / 1024).toFixed(1)} KB` },
      note: `Written in ${Math.round(performance.now() - t0)} ms on this device.`,
    });
  }

  if (ctx.initialFiles.length) void openFile(ctx.initialFiles[0]);
}
