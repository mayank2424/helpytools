import type { ToolContext } from '../../kit/types';
import { h, button, dropZone, fileList, announce } from '../../kit/dom';
import { readText, makeFile } from '../../kit/files';
import { parseCsv, detectDelimiter, toCsv, normalize } from '../csv-editor/logic';
import { mergeTables } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let files: File[] = [];
  const list = h('div');
  const source = h('input', { type: 'checkbox', 'data-cm-source': '' }) as HTMLInputElement;
  const go = button('Merge', run, '', { disabled: true });
  function paint() {
    list.replaceChildren(files.length ? fileList(files, (i) => { files.splice(i, 1); paint(); }) : '');
    go.disabled = files.length < 2;
  }
  async function run() {
    ctx.reset(); ctx.error(null);
    try {
      const tables = await Promise.all(files.map(async (f) => { const t = await readText(f); return normalize(parseCsv(t, detectDelimiter(t))); }));
      const empty = files.filter((_, i) => tables[i].length < 1).map((f) => f.name);
      if (empty.length === files.length) { ctx.error('Those files have no rows to merge.'); return; }
      const r = mergeTables(tables, source.checked ? { source: files.map((f) => f.name) } : {});
      ctx.emitResult({ files: [makeFile(toCsv(r.rows), 'merged.csv', 'text/csv')], summary: `Merged ${files.length} files into ${r.added.toLocaleString('en-US')} rows and ${r.columns} columns.${empty.length ? ` Skipped ${empty.join(', ')} (empty).` : ''}` });
      announce('Merged');
    } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
  }
  const drop = dropZone({ accept: ctx.meta.accepts, multiple: true, label: 'Drop CSV files to merge', hint: 'Two or more. Nothing is uploaded.', onFiles: (f) => { files = [...files, ...f]; paint(); }, onReject: (bad) => ctx.error(`${bad[0].name} is not a CSV or TSV file.`) });
  root.append(drop, list, h('div', { class: 'panel stack' }, h('label', { class: 'row' }, source, 'Add a "source" column with the file each row came from'), h('div', { class: 'row' }, go)));
  if (ctx.initialFiles.length) { files = [...ctx.initialFiles]; paint(); }
}
