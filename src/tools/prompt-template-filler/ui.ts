import type { ToolContext } from '../../kit/types';
import { h, button, field, select, input, debounce, announce } from '../../kit/dom';
import { downloadFile, downloadZip } from '../../kit/download';
import { makeFile } from '../../kit/files';
import { textInput, loadTextFile } from '../json-formatter/devkit';
import { css, issueList, type Issue } from '../token-counter/aikit';
import { parseRows, fillAll, toJsonl, toTxt, zipName, type Rows } from './logic';

const EX_TEMPLATE = 'Write a two-line welcome message for {{name}}, who just joined the {{team}} team in {{city}}. Mention one thing to do in {{city}} this week.';
const EX_ROWS = 'name,team,city\nAsha,Design,Pune\nBo,Platform,Lisbon\n"Carmen, PhD",Research,Bogota\n';

const CSS = `
.tf-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.tf-list li { padding: 10px 12px; background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; font: 400 14px/1.5 var(--mono); white-space: pre-wrap; word-break: break-word; }
.tf-list b { display: block; font: 500 12px/1.3 var(--mono); color: var(--muted); margin-bottom: 4px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let data: Rows | null = null;
  let prompts: string[] = [];
  let base = 'prompts';
  const onError = (m: string) => ctx.error(m);
  const tpl = textInput('Template', { rows: 8, placeholder: 'Write {{column}} where a value goes.', example: () => { rows.area.value = EX_ROWS; return EX_TEMPLATE; }, onInput: () => later() });
  const rows = textInput('Rows (CSV, JSON or JSONL)', {
    rows: 8, placeholder: 'name,city\nAsha,Pune', onInput: () => later(),
    openFile: { accept: ['.csv', '.tsv', '.json', '.jsonl', '.txt', 'text/csv', 'application/json', 'text/plain'], onError, onFile: (f) => { base = f.name.replace(/\.[^.]+$/, '') || 'prompts'; } },
  });
  const idSel = select([{ value: '', label: 'Row number' }], '', () => later());
  const sep = input({ value: '-----', 'aria-describedby': undefined });
  sep.addEventListener('input', () => later());
  const report = h('div', { 'aria-live': 'polite' });
  const stats = h('div', { class: 'stat-row', role: 'group', 'aria-label': 'Totals' });
  const list = h('ol', { class: 'tf-list', 'aria-label': 'Preview of the first prompts' });
  const btns = [
    button('Download JSONL', () => downloadFile(makeFile(toJsonl(prompts, data!.rows, idSel.value), `${base}.jsonl`, 'application/jsonl')), '', { class: 'btn--sm' }),
    button('Download TXT', () => downloadFile(makeFile(toTxt(prompts, sep.value || '-----'), `${base}.txt`, 'text/plain')), 'ghost', { class: 'btn--sm' }),
    button('Download ZIP', () => downloadZip(prompts.map((p, i) => makeFile(p, zipName(i, prompts.length), 'text/plain')), `${base}.zip`), 'ghost', { class: 'btn--sm' }),
  ];

  function run() {
    ctx.error(null);
    prompts = [];
    btns.forEach((b) => (b.disabled = true));
    if (!rows.area.value.trim()) { report.replaceChildren(); stats.replaceChildren(); list.replaceChildren(); data = null; return; }
    try { data = parseRows(rows.area.value); } catch (e) { data = null; ctx.error((e as Error).message); list.replaceChildren(); stats.replaceChildren(); report.replaceChildren(); return; }
    const keep = idSel.value;
    idSel.replaceChildren(...[{ value: '', label: 'Row number' }, ...data.columns.map((c) => ({ value: c, label: c }))].map((o) => h('option', { value: o.value }, o.label)));
    idSel.value = data.columns.includes(keep) ? keep : '';
    const r = fillAll(tpl.area.value, data);
    prompts = r.prompts;
    const issues: Issue[] = [];
    if (!r.vars.length) issues.push({ level: 'warn', text: 'The template has no {{variables}}, so every prompt will be the same.' });
    if (r.missingColumns.length) issues.push({ level: 'error', text: `No column for ${r.missingColumns.map((v) => `{{${v}}}`).join(', ')}. Those stay unfilled. Columns are: ${data.columns.join(', ')}.` });
    if (r.emptyCells) issues.push({ level: 'warn', text: `${r.emptyCells} empty ${r.emptyCells === 1 ? 'cell' : 'cells'} filled in as blank text.` });
    if (r.unusedColumns.length) issues.push({ level: 'info', text: `Not used by the template: ${r.unusedColumns.join(', ')}.` });
    if (!issues.length) issues.push({ level: 'ok', text: 'Every variable has a column.' });
    report.replaceChildren(issueList(issues));
    stats.replaceChildren(
      h('div', { class: 'stat' }, h('span', null, 'Prompts'), h('b', { 'data-count': '' }, prompts.length.toLocaleString('en-US'))),
      h('div', { class: 'stat' }, h('span', null, 'Variables'), h('b', null, String(r.vars.length))),
      h('div', { class: 'stat' }, h('span', null, 'Read as'), h('b', null, data.kind.toUpperCase())));
    list.replaceChildren(...prompts.slice(0, 5).map((p, i) => h('li', null, h('b', null, `Row ${i + 1}`), p)));
    if (prompts.length > 5) list.append(h('li', { class: 'muted', style: 'background:none;border:0;padding:0' }, `And ${prompts.length - 5} more in the download.`));
    btns.forEach((b) => (b.disabled = !prompts.length));
    announce(`${prompts.length} prompts ready.`);
  }
  const later = debounce(run, 200);

  root.append(css('prompt-template-filler', CSS),
    h('div', { class: 'split' },
      h('div', { class: 'stack' }, tpl.el, rows.el, h('div', { class: 'grid-2' }, field('Id for JSONL', idSel), field('TXT separator line', sep))),
      h('div', { class: 'stack' }, stats, report, h('div', { class: 'row' }, ...btns), list)));
  btns.forEach((b) => (b.disabled = true));
  const f = ctx.initialFiles[0];
  if (f) { base = f.name.replace(/\.[^.]+$/, ''); loadTextFile(f, (v) => { rows.area.value = v; run(); }, onError); }
}
