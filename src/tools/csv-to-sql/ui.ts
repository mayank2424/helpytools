import type { ToolContext } from '../../kit/types';
import { h, field, input, textarea, button, dropZone, copyButton, debounce, announce } from '../../kit/dom';
import { readText, makeFile, baseName } from '../../kit/files';
import { parseCsv, detectDelimiter, normalize } from '../csv-editor/logic';
import { toSql, sqlName } from './logic';

const SAMPLE = 'id,name,postcode,price\n1,Blue mug,560001,249.5\n2,O\'Brien notebook,012345,120\n3,Desk lamp,,1899\n';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const src = textarea({ spellcheck: 'false', rows: '8', 'aria-label': 'CSV text', 'data-sq-src': '', style: 'font: 13px/1.5 var(--mono); white-space: pre;' });
  src.value = SAMPLE;
  const table = input({ type: 'text', value: 'products', 'data-sq-table': '' });
  const create = h('input', { type: 'checkbox', checked: true }) as HTMLInputElement;
  const out = h('pre', { class: 'panel', 'data-sq-out': '', style: 'margin:0; overflow:auto; max-height:420px; font: 13px/1.55 var(--mono); white-space: pre;' });
  const info = h('p', { class: 'muted', 'aria-live': 'polite', 'data-sq-info': '' });
  let sql = '';
  function render() {
    const text = src.value;
    const rows = text.trim() ? normalize(parseCsv(text, detectDelimiter(text))) : [];
    if (rows.length < 2) { sql = ''; out.textContent = ''; info.textContent = ''; ctx.error(text.trim() ? 'Add a header row and at least one row of data.' : 'Paste CSV text or drop a file.'); return; }
    ctx.error(null);
    const r = toSql(rows, table.value, { create: create.checked });
    sql = r.sql;
    out.textContent = sql.length > 60000 ? `${sql.slice(0, 60000)}\n... (preview shortened; copy or download gives all of it)` : sql;
    info.textContent = `${r.count.toLocaleString('en-US')} rows · ${r.columns.map((c) => `${c.name} ${c.type}`).join(', ')}`;
  }
  const live = debounce(render, 200);
  src.addEventListener('input', live); table.addEventListener('input', live); create.addEventListener('change', render);
  const drop = dropZone({ accept: ctx.meta.accepts, label: 'Drop a CSV file', hint: 'or paste CSV text below. Nothing is uploaded.', onFiles: async ([f]) => { src.value = await readText(f); table.value = sqlName(baseName(f.name), 'my_table'); render(); announce(`Opened ${f.name}`); }, onReject: (bad) => ctx.error(`${bad[0].name} is not a CSV or TSV file.`) });
  root.append(drop, h('div', { class: 'panel stack' }, field('CSV text', src), field('Table name', table), h('label', { class: 'row' }, create, 'Include CREATE TABLE')),
    h('div', { class: 'stack' }, info, out, h('div', { class: 'row' }, copyButton(() => sql, 'Copy SQL'),
      button('Download .sql', () => { if (sql) ctx.emitResult({ files: [makeFile(sql, `${sqlName(table.value, 'my_table')}.sql`, 'application/sql')], summary: 'SQL file ready.' }); }, 'ghost'))));
  const first = ctx.initialFiles[0];
  if (first) void readText(first).then((t) => { src.value = t; table.value = sqlName(baseName(first.name), 'my_table'); render(); }); else render();
}
