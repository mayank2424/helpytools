import type { ToolContext } from '../../kit/types';
import { h, button, field, select, segmented, dropZone, fileList, progress, announce } from '../../kit/dom';
import { formatBytes } from '../../kit/format';
import { runJob, isAbort } from '../../kit/job';
import { textStyles, labelled, acceptList } from '../word-counter/text-ui';
import { FORMATS, type OutFormat } from './logic';
import type { SheetIn, Inspect, Converted } from './worker';

const ACCEPT = ['.xlsx', '.xls', '.ods', '.csv', '.tsv', '.json'];
const SAMPLE_CSV = 'Month,Visitors,Signups,Revenue\nJanuary,1200,48,960\nFebruary,1350,61,1220\nMarch,1610,70,1400\nApril,1580,66,1320\n';
const work = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

/** PRESET keys: `to` (one of the FORMATS values, the starting output format). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  textStyles(root);
  let files: File[] = [];
  let to: OutFormat = FORMATS.some((f) => f.value === ctx.preset.to) ? (ctx.preset.to as OutFormat) : 'xlsx';
  let ctrl: AbortController | null = null;
  const prog = progress();
  const listSlot = h('div');
  const sheetSel = select([{ value: '', label: 'First sheet' }], '');
  const previewEl = h('div', { class: 'table-wrap' });
  const info = h('p', { class: 'tx__status', role: 'status' });
  const fmtSeg = segmented('Convert to', FORMATS.map((f) => ({ value: f.value, label: f.label })), to, (v) => { to = v as OutFormat; paint(); });
  const go = button('Convert', () => void run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const settings = h('div', { class: 'stack', hidden: true },
    h('div', { class: 'tx__opts' }, labelled('Convert to', fmtSeg), field('Sheet', sheetSel)), previewEl, info, h('div', { class: 'row' }, go, cancel));

  const drop = dropZone({
    accept: ACCEPT, multiple: true, label: 'Drop spreadsheets here',
    hint: `${acceptList(ACCEPT)}. Converted on your device; nothing is uploaded.`,
    onFiles: (f) => { files = [...files, ...f]; ctx.error(null); void inspect(); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not a spreadsheet this tool reads. It converts ${acceptList(ACCEPT)} files.`),
  });
  const sample = button('Try an example', () => { files = [new File([SAMPLE_CSV], 'monthly-stats.csv', { type: 'text/csv' })]; ctx.error(null); void inspect(); }, 'ghost', { class: 'btn--sm' });

  function paint() {
    listSlot.replaceChildren(files.length ? fileList(files, (i) => { files.splice(i, 1); if (files.length) void inspect(); else { settings.hidden = true; paint(); } }) : '');
    go.disabled = !files.length;
    go.textContent = `Convert ${files.length > 1 ? `${files.length} files ` : ''}to ${FORMATS.find((f) => f.value === to)!.label.replace(/ \(.*\)/, '')}`;
  }

  async function inspect() {
    paint();
    if (!files.length) return;
    const f = files[0];
    prog.busy(`Reading ${f.name}`);
    try {
      const buf = await f.arrayBuffer();
      const r = await runJob<Inspect>(work, { op: 'inspect', file: { name: f.name, buf } } satisfies SheetIn, { transfer: [buf] });
      const opts = r.sheets.map((s) => ({ value: s.name, label: `${s.name} (${s.rows} rows)` }));
      sheetSel.replaceChildren(...opts.map((o) => h('option', { value: o.value }, o.label)), ...(r.sheets.length > 1 ? [h('option', { value: '__all__' }, 'All sheets')] : []));
      sheetSel.value = r.sheets[0]?.name || '';
      previewEl.replaceChildren(r.preview.length ? h('table', { class: 'table' }, h('caption', { class: 'muted', style: 'text-align:left;font-size:13px;padding-bottom:6px' }, `First rows of ${f.name}`),
        h('tbody', null, r.preview.map((row, i) => h('tr', null, row.map((c) => h(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'col' } : null, c)))))) : h('p', { class: 'muted' }, 'The first sheet is empty.'));
      info.textContent = `${r.sheets.length} ${r.sheets.length === 1 ? 'sheet' : 'sheets'} in ${f.name}.`;
      settings.hidden = false;
      announce(`${f.name} is ready to convert.`);
    } catch (e) {
      files = files.slice(1);
      settings.hidden = !files.length;
      paint();
      ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); }
  }

  async function run() {
    ctx.reset();
    ctrl = new AbortController();
    go.disabled = true; cancel.hidden = false;
    const t0 = performance.now();
    try {
      const inputs = await Promise.all(files.map(async (f) => ({ name: f.name, buf: await f.arrayBuffer() })));
      const out = await runJob<Converted[]>(work, { op: 'convert', files: inputs, to, sheet: sheetSel.value } satisfies SheetIn,
        { signal: ctrl.signal, transfer: inputs.map((i) => i.buf), onProgress: (p, l) => prog.set(p, l) });
      const results = out.map((c) => new File([c.buf], c.name, { type: c.type }));
      const inSize = files.reduce((n, f) => n + f.size, 0);
      ctx.emitResult({ files: results, summary: `Converted ${files.length} ${files.length === 1 ? 'file' : 'files'} into ${results.length} ${FORMATS.find((f) => f.value === to)!.label} ${results.length === 1 ? 'file' : 'files'}.` });
      ctx.statement({
        title: 'Spreadsheet conversion',
        lines: [
          ...out.slice(0, 6).map((c) => ({ label: c.name, value: `${c.rows.toLocaleString('en-US')} rows` })),
          { label: 'In', value: formatBytes(inSize) },
          { label: 'Out', value: formatBytes(results.reduce((n, f) => n + f.size, 0)) },
        ],
        total: { label: 'FILES', value: String(results.length) },
        note: `Converted with SheetJS in ${Math.round(performance.now() - t0)} ms.`,
      });
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); cancel.hidden = true; go.disabled = !files.length; }
  }

  root.append(drop, h('div', { class: 'tx__bar' }, sample), listSlot, prog.el, settings);
  if (ctx.initialFiles.length) { files = ctx.initialFiles.filter((f) => ACCEPT.some((a) => f.name.toLowerCase().endsWith(a))); void inspect(); }
  paint();
}
