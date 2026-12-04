import type { ToolContext } from '../../kit/types';
import { h, button, field, textarea, checkbox, copyButton, announce, debounce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { downloadFile } from '../../kit/download';
import { textStyles, fileButton, readTextFile, acceptList } from '../word-counter/text-ui';
import { gfmTableRows, type Align } from '../html-to-markdown/logic';
import { colName, normalize } from '../csv-editor/logic';
import { parsePasted } from './logic';

const CSS = `
.mt__wrap { position: relative; overflow-x: auto; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); }
.mt__grid { border-collapse: collapse; }
.mt__grid th, .mt__grid td { border-bottom: 1px solid var(--rule); padding: 4px; vertical-align: middle; }
.mt__grid th { font: 500 12px/1.2 var(--mono); color: var(--muted); }
.mt__grid input { min-width: 120px; min-height: 40px; padding: 6px 8px; font-size: 15px; }
.mt__grid tr.is-head input { font-weight: 600; }
.mt__grid .select { min-height: 36px; padding: 4px 30px 4px 8px; font-size: 13px; min-width: 120px; }
.mt__x { width: 36px; height: 36px; border: 0; background: transparent; color: var(--muted); border-radius: 6px; cursor: pointer; font-size: 18px; }
.mt__x:hover { background: var(--paper-2); color: var(--ink); }
.mt__rown { font: 400 12px/1 var(--mono); color: var(--muted); text-align: right; padding-right: 6px; }
`;

const MAX_ROWS = 1000;
const SAMPLE = 'Plan\tPrice\tStorage\tUsers\nFree\t$0\t5 GB\t1\nPro\t$8\t100 GB\t5\nTeam\t$20\t1 TB\tUnlimited';

export function mount(root: HTMLElement, ctx: ToolContext) {
  textStyles(root, CSS);
  let rows: string[][] = [['Column 1', 'Column 2', 'Column 3'], ['', '', ''], ['', '', '']];
  let align: Align[] = [null, null, null];
  const out = textarea({ readonly: true, rows: 10 });
  const pretty = checkbox('Line up the pipes', true, () => paintOut());
  const status = h('p', { class: 'tx__status', role: 'status' });
  const gridWrap = h('div', { class: 'mt__wrap' });
  const paste = textarea({ rows: 5, placeholder: 'Paste cells from a spreadsheet, CSV or a Markdown table, then press Use pasted data.' });

  const md = () => gfmTableRows(rows, align, pretty.input.checked).join('\n');
  const paintOut = () => {
    out.value = md();
    status.textContent = `${rows.length - 1} ${rows.length === 2 ? 'row' : 'rows'}, ${rows[0].length} ${rows[0].length === 1 ? 'column' : 'columns'}.`;
  };
  const paintOutSoon = debounce(paintOut, 80);

  function paintGrid() {
    const cols = rows[0].length;
    const alignRow = h('tr', null, h('th', null, h('span', { class: 'sr-only' }, 'Row')),
      ...Array.from({ length: cols }, (_, c) => {
        const s = h('select', { class: 'select', 'aria-label': `Column ${colName(c)} alignment` },
          h('option', { value: '' }, 'Default'), h('option', { value: 'left' }, 'Left'), h('option', { value: 'center' }, 'Center'), h('option', { value: 'right' }, 'Right')) as HTMLSelectElement;
        s.value = align[c] || '';
        s.addEventListener('change', () => { align[c] = (s.value || null) as Align; paintOut(); });
        return h('th', { scope: 'col' }, h('div', { class: 'row', style: 'gap:2px;flex-wrap:nowrap' }, h('span', { 'aria-hidden': 'true' }, colName(c)), s,
          h('button', { type: 'button', class: 'mt__x', 'aria-label': `Delete column ${colName(c)}`, disabled: cols <= 1, onclick: () => { rows = rows.map((r) => r.filter((_, i) => i !== c)); align.splice(c, 1); paintAll(); } }, '×')));
      }), h('th', null, h('span', { class: 'sr-only' }, 'Delete')));
    const body = rows.slice(0, MAX_ROWS).map((r, ri) => h('tr', { class: ri === 0 ? 'is-head' : '' },
      h('td', { class: 'mt__rown' }, ri === 0 ? 'Head' : String(ri)),
      ...r.map((v, ci) => {
        const inp = h('input', { class: 'input', value: v, 'aria-label': ri === 0 ? `Header, column ${colName(ci)}` : `Row ${ri}, column ${colName(ci)}`, 'data-r': String(ri), 'data-c': String(ci) }) as HTMLInputElement;
        inp.addEventListener('input', () => { rows[ri][ci] = inp.value; paintOutSoon(); });
        inp.addEventListener('paste', (e) => {
          const t = e.clipboardData?.getData('text/plain') || '';
          if (!/[\t\n]/.test(t.trim())) return;
          e.preventDefault();
          spill(parsePasted(t).rows, ri, ci);
        });
        return h('td', null, inp);
      }),
      h('td', null, ri === 0 ? '' : h('button', { type: 'button', class: 'mt__x', 'aria-label': `Delete row ${ri}`, onclick: () => { rows.splice(ri, 1); if (rows.length < 2) rows.push(Array(rows[0].length).fill('')); paintAll(); } }, '×')),
    ));
    gridWrap.replaceChildren(h('table', { class: 'mt__grid' }, h('caption', { class: 'sr-only' }, 'Table cells'), h('thead', null, alignRow), h('tbody', null, body)));
    if (rows.length > MAX_ROWS) gridWrap.append(h('p', { class: 'muted', style: 'padding:8px 12px;font-size:13px' }, `The grid shows the first ${MAX_ROWS} rows. The Markdown includes all ${rows.length - 1}.`));
  }
  const paintAll = () => { rows = normalize(rows); while (align.length < rows[0].length) align.push(null); align = align.slice(0, rows[0].length); paintGrid(); paintOut(); };

  /** Paste a block of cells starting at a cell, growing the table as needed. */
  function spill(block: string[][], r0: number, c0: number) {
    block.forEach((br, i) => br.forEach((v, j) => {
      while (rows.length <= r0 + i) rows.push(Array(rows[0].length).fill(''));
      rows[r0 + i][c0 + j] = v;
    }));
    paintAll();
    announce(`Pasted ${block.length} rows.`);
  }

  const useData = (text: string) => {
    const t = parsePasted(text);
    if (!t.rows.length) { ctx.error('There is no table in that text. Paste rows of cells separated by tabs, commas or pipes.'); return; }
    ctx.error(null);
    rows = t.rows.map((r) => r.map((c) => c.trim()));
    align = t.align;
    paintAll();
    announce(`Table with ${rows.length - 1} rows and ${rows[0].length} columns ready.`);
  };
  const ACCEPT = ['.csv', '.tsv', '.md', '.txt', 'text/csv', 'text/tab-separated-values', 'text/plain', 'text/markdown'];
  const openFiles = async (files: File[]) => {
    try { const t = await readTextFile(files[0]); paste.value = t; useData(t); } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
  };

  root.append(
    h('div', { class: 'tx__bar' },
      button('Try an example', () => { paste.value = SAMPLE; useData(SAMPLE); align = [null, 'right', 'right', 'center']; paintAll(); }, 'ghost', { class: 'btn--sm' }),
      button('Add row', () => { rows.push(Array(rows[0].length).fill('')); paintAll(); (gridWrap.querySelector(`input[data-r="${rows.length - 1}"]`) as HTMLInputElement | null)?.focus(); }, 'ghost', { class: 'btn--sm' }),
      button('Add column', () => { rows = rows.map((r, i) => [...r, i === 0 ? `Column ${r.length + 1}` : '']); align.push(null); paintAll(); }, 'ghost', { class: 'btn--sm' }),
      button('Clear', () => { rows = [['Column 1', 'Column 2', 'Column 3'], ['', '', ''], ['', '', '']]; align = [null, null, null]; paintAll(); }, 'ghost', { class: 'btn--sm' }),
    ),
    gridWrap,
    h('details', { class: 'panel' }, h('summary', { style: 'cursor:pointer;font-weight:600' }, 'Paste or open data'),
      h('div', { class: 'stack', style: 'margin-top:12px' }, field('Cells from a spreadsheet, CSV or Markdown table', paste),
        h('div', { class: 'tx__bar' }, button('Use pasted data', () => useData(paste.value), '', { class: 'btn--sm' }),
          fileButton({ accept: ACCEPT, onFiles: openFiles, onReject: (b) => ctx.error(`${b[0].name} is not a table file. Open ${acceptList(ACCEPT)}.`) })))),
    h('div', { class: 'tx__opts' }, pretty),
    field('Markdown', out),
    h('div', { class: 'tx__bar' }, copyButton(() => out.value), button('Download', () => downloadFile(makeFile(out.value, 'table.md', 'text/markdown')), 'ghost', { class: 'btn--sm' })),
    status,
  );
  paintAll();
  if (ctx.initialFiles.length) void openFiles(ctx.initialFiles);
}
