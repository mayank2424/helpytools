import type { ToolContext } from '../../kit/types';
import { h, input, select, button, dropZone, copyButton, debounce, announce } from '../../kit/dom';
import { readText, makeFile, baseName } from '../../kit/files';
import { parseCsv, detectDelimiter, toCsv, normalize, compareCells } from '../csv-editor/logic';
import { chartPanel, chartCss } from '../csv-chart/chart-panel';
import { OPS, filterRows, trimCells, dropEmptyRows, dedupe, pickColumns, profile, toRecords, toMarkdown, type Rule, type Op } from './logic';

const css = `
.tx-cs { display: grid; gap: 14px; }
.tx-cs__bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.tx-cs__bar .sp { flex: 1; }
.tx-cs__search { flex: 1 1 240px; min-width: 0; }
.tx-cs__rule { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1.2fr) auto; gap: 8px; align-items: center; }
.tx-cs__x { width: 36px; height: 36px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); color: var(--ink-2); font-size: 18px; cursor: pointer; }
.tx-cs__cols { display: flex; flex-wrap: wrap; gap: 6px; }
.tx-cs__col { height: 30px; padding: 0 11px; border: 1px solid var(--line-strong); border-radius: 999px; background: var(--accent-soft); color: var(--accent-ink); font: 600 13px/1 var(--sans); cursor: pointer; }
.tx-cs__col[aria-pressed='false'] { background: transparent; color: var(--ink-2); text-decoration: line-through; }
.tx-cs__count { font-weight: 700; }
.tx-cs__wrap { overflow: auto; max-height: 460px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); }
.tx-cs table { border-collapse: collapse; width: max-content; min-width: 100%; font-size: 13.5px; }
.tx-cs th, .tx-cs td { padding: 8px 12px; border-bottom: 1px solid var(--line); text-align: left; white-space: nowrap; max-width: 320px; overflow: hidden; text-overflow: ellipsis; }
.tx-cs th { position: sticky; top: 0; z-index: 1; background: var(--surface-2); padding: 0; }
.tx-cs th button { width: 100%; padding: 9px 12px; border: 0; background: transparent; color: var(--ink); font: 700 13px/1.2 var(--sans); text-align: left; cursor: pointer; white-space: nowrap; }
.tx-cs td.is-num { text-align: right; font-variant-numeric: tabular-nums; }
.tx-cs__stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); gap: 10px; }
.tx-cs__stat { display: grid; gap: 6px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); min-width: 0; }
.tx-cs__stat h3 { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tx-cs__stat p { margin: 0; font-size: 12.5px; color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tx-cs__meter { height: 5px; border-radius: 3px; background: var(--line); overflow: hidden; }
.tx-cs__meter i { display: block; height: 100%; background: var(--accent); }
.tx-cs__tag { justify-self: start; padding: 3px 8px; border-radius: 999px; background: var(--surface-2); font-size: 11.5px; font-weight: 700; color: var(--ink-2); }
@media (max-width: 700px) { .tx-cs__rule { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
`;
const SAMPLE = 'order,customer,city,amount,status\n1001,Asha Rao,Pune,1250,paid\n1002,Leo Martin,Delhi,480,pending\n1003,Mina Park,Pune,2310,paid\n1001,Asha Rao,Pune,1250,paid\n1005,Sam Lee,Mumbai,,refunded\n1006,Noor Khan,Delhi,920,paid\n1007,Leo Martin,Delhi,75,paid\n';
const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en-US');

export function mount(root: HTMLElement, ctx: ToolContext) {
  let rows: string[][] = [];
  let name = 'data';
  let rules: Rule[] = [];
  let hidden = new Set<number>();
  let sort: { col: number; dir: 1 | -1 } | null = null;
  let view: string[][] = [];

  const search = input({ type: 'search', placeholder: 'Search every column', class: 'input tx-cs__search', 'aria-label': 'Search every column', 'data-cs-search': '' });
  const count = h('p', { class: 'tx-cs__count', 'aria-live': 'polite', 'data-cs-count': '' });
  const ruleBox = h('div', { class: 'stack' });
  const colBox = h('div', { class: 'tx-cs__cols', role: 'group', 'aria-label': 'Columns to keep' });
  const tableWrap = h('div', { class: 'tx-cs__wrap', tabindex: '0', role: 'region', 'aria-label': 'Rows' });
  const stats = h('div', { class: 'tx-cs__stats', 'aria-label': 'What is in each column' });
  const work = h('div', { class: 'tx-cs', hidden: true });
  const chart = chartPanel((files, summary) => ctx.emitResult({ files, summary }));

  const shown = () => rows[0].map((_, i) => i).filter((i) => !hidden.has(i));
  function compute() {
    let out = filterRows(rows, search.value, rules);
    if (sort) { const s = sort; out = [out[0], ...out.slice(1).sort((a, b) => compareCells(a[s.col] ?? '', b[s.col] ?? '') * s.dir)]; }
    view = pickColumns(out, shown());
  }
  function paint() {
    compute();
    const n = view.length - 1, total = rows.length - 1;
    count.textContent = n === total ? `${total.toLocaleString('en-US')} rows, ${view[0].length} columns` : `${n.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} rows match, ${view[0].length} columns`;
    const prof = profile(view);
    const cols = shown();
    tableWrap.replaceChildren(h('table', null,
      h('thead', null, h('tr', null, ...view[0].map((c, i) => { const b = h('button', { type: 'button', title: 'Sort by this column' }, `${c || `Column ${i + 1}`}${sort && sort.col === cols[i] ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}`); b.addEventListener('click', () => { sort = sort && sort.col === cols[i] ? (sort.dir === 1 ? { col: cols[i], dir: -1 } : null) : { col: cols[i], dir: 1 }; paint(); }); return h('th', { scope: 'col' }, b); }))),
      h('tbody', null, ...view.slice(1, 201).map((r) => h('tr', null, ...r.map((c, i) => h('td', { class: prof[i]?.numeric ? 'is-num' : '', title: c }, c)))))));
    chart.setRows(view, name);
    stats.replaceChildren(...prof.map((p) => {
      const body = view.length - 1;
      return h('section', { class: 'tx-cs__stat' }, h('h3', { title: p.name }, p.name), h('span', { class: 'tx-cs__tag' }, p.numeric ? 'Numbers' : 'Text'),
        h('div', { class: 'tx-cs__meter', title: 'How full this column is' }, h('i', { style: `width:${body ? Math.round((p.filled / body) * 100) : 0}%` })),
        h('p', null, `${p.filled} filled · ${p.empty} empty · ${p.unique} different`),
        p.numeric ? h('p', null, `${fmt(p.min!)} to ${fmt(p.max!)} · total ${fmt(p.sum!)} · average ${fmt(p.mean!)}`) : h('p', { title: p.top.map(([v, k]) => `${v} (${k})`).join(', ') }, p.top.length ? `Most common: ${p.top.map(([v, k]) => `${v} (${k})`).join(', ')}` : 'No values'));
    }));
  }
  function paintCols() {
    colBox.replaceChildren(...rows[0].map((c, i) => { const b = h('button', { type: 'button', class: 'tx-cs__col', 'aria-pressed': String(!hidden.has(i)) }, c || `Column ${i + 1}`); b.addEventListener('click', () => { if (hidden.has(i)) hidden.delete(i); else if (hidden.size < rows[0].length - 1) hidden.add(i); paintCols(); paint(); }); return b; }));
  }
  function paintRules() {
    ruleBox.replaceChildren(...rules.map((r, i) => {
      const col = select(rows[0].map((c, j) => ({ value: String(j), label: c || `Column ${j + 1}` })), String(r.col), (v) => { r.col = Number(v); paint(); });
      const op = select(OPS, r.op, (v) => { r.op = v as Op; val.hidden = v === 'empty' || v === 'filled'; paint(); });
      const val = input({ type: 'text', value: r.value, placeholder: 'value', 'aria-label': 'Filter value' });
      val.hidden = r.op === 'empty' || r.op === 'filled';
      val.addEventListener('input', debounce(() => { r.value = val.value; paint(); }, 150));
      col.setAttribute('aria-label', 'Filter column'); op.setAttribute('aria-label', 'Filter rule');
      const x = h('button', { type: 'button', class: 'tx-cs__x', 'aria-label': 'Remove this filter' }, '×');
      x.addEventListener('click', () => { rules.splice(i, 1); paintRules(); paint(); });
      return h('div', { class: 'tx-cs__rule' }, col, op, val, x);
    }));
  }
  function load(text: string, file: string) {
    const parsed = normalize(parseCsv(text, detectDelimiter(text)));
    if (parsed.length < 2 || !parsed[0].length) { ctx.error('That file has no rows to show. It needs a header row and at least one row of data.'); return; }
    ctx.error(null); ctx.reset();
    rows = parsed; name = baseName(file) || 'data'; rules = []; hidden = new Set(); sort = null; search.value = '';
    work.hidden = false;
    paintCols(); paintRules(); paint();
    announce(`Opened ${file}: ${count.textContent}`);
  }
  const clean = (label: string, fn: () => string) => button(label, () => { if (!rows.length) return; const msg = fn(); paint(); announce(msg); count.textContent = `${msg} ${count.textContent}`; }, 'ghost', { class: 'btn--sm' });
  const save = (label: string, make: () => File) => button(label, () => { compute(); ctx.emitResult({ files: [make()], summary: `${(view.length - 1).toLocaleString('en-US')} rows and ${view[0].length} columns exported.` }); }, '', { class: 'btn--sm' });
  search.addEventListener('input', debounce(paint, 120));

  const drop = dropZone({ accept: ctx.meta.accepts, label: 'Drop a CSV or TSV file', onFiles: async ([f]) => load(await readText(f), f.name), onReject: (bad) => ctx.error(`${bad[0].name} is not a CSV or TSV file.`) });
  work.append(
    h('div', { class: 'panel stack' },
      h('div', { class: 'tx-cs__bar' }, search, button('Add a filter', () => { rules.push({ col: 0, op: 'contains', value: '' }); paintRules(); }, 'ghost', { class: 'btn--sm' })),
      ruleBox,
      h('div', { class: 'tx-cs__bar' },
        clean('Trim spaces', () => { rows = trimCells(rows); return 'Spaces trimmed.'; }),
        clean('Remove duplicate rows', () => { const d = dedupe(rows); rows = d.rows; return `${d.removed} duplicate ${d.removed === 1 ? 'row' : 'rows'} removed.`; }),
        clean('Remove blank rows', () => { const before = rows.length; rows = dropEmptyRows(rows); return `${before - rows.length} blank ${before - rows.length === 1 ? 'row' : 'rows'} removed.`; })),
      h('p', { class: 'muted', style: 'font-size:13px' }, 'Columns to keep (click to hide or show):'), colBox),
    h('div', { class: 'tx-cs__bar' }, count, h('span', { class: 'sp' }),
      save('Export CSV', () => makeFile(toCsv(view), `${name}-studio.csv`, 'text/csv')),
      save('Export JSON', () => makeFile(JSON.stringify(toRecords(view), null, 2), `${name}.json`, 'application/json')),
      copyButton(() => { compute(); return toMarkdown(view); }, 'Copy as Markdown')),
    tableWrap, h('p', { class: 'muted', style: 'font-size:13px' }, 'The table shows the first 200 matching rows. Counts, column cards, the chart and exports use all of them.'), stats,
    h('section', { class: 'panel stack', 'aria-label': 'Chart' }, h('h2', { style: 'font-size:18px' }, 'Chart these rows'), h('p', { class: 'muted', style: 'font-size:13.5px' }, 'The chart follows your search, filters and hidden columns.'), chart.el));
  root.append(h('style', null, css + chartCss), drop, h('div', { class: 'row' }, button('Load a sample', () => load(SAMPLE, 'orders.csv'), 'ghost', { class: 'btn--sm', 'data-cs-sample': '' })), work);
  const first = ctx.initialFiles[0];
  if (first) void readText(first).then((t) => load(t, first.name));
}
