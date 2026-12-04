import type { ToolContext } from '../../kit/types';
import { h, field, textarea, button, checkbox, segmented, announce, debounce } from '../../kit/dom';
import { makeFile, baseName } from '../../kit/files';
import { downloadFile, copyText } from '../../kit/download';
import { runJob, isAbort } from '../../kit/job';
import { textStyles, fileButton, acceptDrops, readTextFile, labelled, acceptList } from '../word-counter/text-ui';
import { collapseRows, type Row, type Seg } from './logic';
import type { DiffInput, DiffOutput } from './worker';

const SAMPLE_A = `Shopping list
- 2 litres of milk
- bread
- eggs (a dozen)
- coffee beans

Pick up the parcel before 5 pm.
Call Sam about Saturday.`;
const SAMPLE_B = `Shopping list
- 1 litre of milk
- bread
- eggs (half a dozen)
- coffee beans
- oranges

Pick up the parcel before 6 pm.
Call Sam about Saturday.`;

const CSS = `
.df__inputs .textarea { min-height: 200px; }
.df__summary { display: flex; flex-wrap: wrap; gap: 8px 18px; font: 500 14px/1.4 var(--mono); }
.df__add { color: var(--ok); }
.df__del { color: var(--err); }
.df__view { border: 1px solid var(--rule); border-radius: 8px; background: var(--card); overflow: auto; max-height: 640px; font: 400 13px/1.55 var(--mono); }
.df__grid { display: grid; min-width: 0; }
.df__grid--side { grid-template-columns: max-content minmax(0, 1fr) max-content minmax(0, 1fr); }
.df__grid--inline { grid-template-columns: max-content max-content max-content minmax(0, 1fr); }
.df__grid > span { padding: 1px 8px; white-space: pre-wrap; word-break: break-word; min-height: 1.55em; }
.df__n { color: var(--muted); text-align: right; user-select: none; background: var(--paper-2); font-size: 12px; }
.df__sign { color: var(--muted); user-select: none; }
.df__grid .is-add { background: var(--ok-soft); }
.df__grid .is-del { background: var(--err-soft); }
.df__grid .is-empty { background: var(--paper-2); }
.df__view ins { text-decoration: none; background: color-mix(in srgb, var(--ok) 28%, transparent); border-radius: 2px; }
.df__view del { text-decoration: line-through; text-decoration-color: color-mix(in srgb, var(--err) 70%, transparent); background: color-mix(in srgb, var(--err) 24%, transparent); border-radius: 2px; }
.df__skip { grid-column: 1 / -1; text-align: center; color: var(--muted); background: var(--paper-2); border-block: 1px dashed var(--rule); padding: 4px; font-size: 12px; }
.df__panes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
.df__pane { padding: 12px; white-space: pre-wrap; word-break: break-word; }
.df__pane + .df__pane { border-left: 1px solid var(--rule); }
@media (max-width: 640px) { .df__pane + .df__pane { border-left: 0; border-top: 1px solid var(--rule); } }
`;

const ACCEPT = ['.txt', '.md', '.markdown', '.csv', '.tsv', '.json', '.html', '.htm', '.css', '.js', '.mjs', '.ts', '.xml', '.yaml', '.yml', '.toml', '.ini', '.log', '.srt', '.vtt', '.sql', '.py', '.rb', '.go', '.rs', '.java', '.c', '.h', '.cpp', '.swift', '.kt', '.sh', 'text/plain', 'text/markdown', 'text/csv'];
const MAX_ROWS = 20_000;

export function mount(root: HTMLElement, ctx: ToolContext) {
  textStyles(root, CSS);
  let unit: DiffInput['unit'] = 'lines';
  let view: 'side' | 'inline' = window.matchMedia('(max-width: 640px)').matches ? 'inline' : 'side';
  let nameA = 'original.txt';
  let nameB = 'changed.txt';
  let last: DiffOutput | null = null;
  let ctrl: AbortController | null = null;

  const a = textarea({ rows: 10, placeholder: 'Paste the original text, or drop a file here.' });
  const b = textarea({ rows: 10, placeholder: 'Paste the changed text, or drop a file here.' });
  const summary = h('div', { class: 'df__summary', role: 'status' });
  const out = h('div', { class: 'df__view', role: 'region', 'aria-label': 'Differences', tabindex: '0' });
  const note = h('p', { class: 'muted', style: 'font-size:13px' });

  const load = (target: HTMLTextAreaElement, which: 'a' | 'b') => async (files: File[]) => {
    ctx.error(null);
    try {
      const f = files[0];
      target.value = await readTextFile(f);
      if (which === 'a') nameA = f.name; else nameB = f.name;
      announce(`Opened ${f.name}.`);
      schedule();
    } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
  };
  const reject = (bad: File[]) => ctx.error(`${bad[0].name} is not a text file. This tool compares plain text files such as ${acceptList(['.txt', '.md', '.csv', '.json'])}.`);
  const loadA = load(a, 'a');
  const loadB = load(b, 'b');
  acceptDrops(a, { accept: ACCEPT, onFiles: loadA, onReject: reject });
  acceptDrops(b, { accept: ACCEPT, onFiles: loadB, onReject: reject });

  const ci = checkbox('Ignore case', false, () => schedule());
  const ws = checkbox('Ignore whitespace', false, () => schedule());
  const changesOnly = checkbox('Hide unchanged lines', false, () => paint());
  const unitSeg = segmented('Compare by', [{ value: 'lines', label: 'Line' }, { value: 'words', label: 'Word' }, { value: 'chars', label: 'Character' }], unit, (v) => { unit = v as DiffInput['unit']; changesOnly.hidden = unit !== 'lines'; schedule(); });
  const viewSeg = segmented('View', [{ value: 'side', label: 'Side by side' }, { value: 'inline', label: 'Inline' }], view, (v) => { view = v as typeof view; paint(); });

  const dlPatch = button('Download .diff', () => {
    if (!last) return;
    downloadFile(makeFile(last.patch, `${baseName(nameB)}.diff`, 'text/x-diff'));
  }, 'ghost', { class: 'btn--sm', disabled: true });
  const copyPatch = button('Copy patch', async () => {
    if (!last) return;
    const ok = await copyText(last.patch);
    copyPatch.textContent = ok ? 'Copied' : 'Press Cmd+C to copy';
    setTimeout(() => (copyPatch.textContent = 'Copy patch'), 1400);
  }, 'ghost', { class: 'btn--sm', disabled: true });

  const segsTo = (segs: Seg[] | string, side: 'l' | 'r' | 'both') => {
    if (typeof segs === 'string') return [segs];
    return segs.map((s) => (s.k === 0 ? s.t : s.k === 1 ? (side === 'l' ? '' : h('ins', null, s.t)) : (side === 'r' ? '' : h('del', null, s.t))));
  };

  function paint() {
    if (!last) { out.replaceChildren(); return; }
    note.textContent = '';
    if (last.timedOut) {
      out.replaceChildren(h('p', { class: 'df__pane' }, 'These texts are too different to compare by ' + (unit === 'chars' ? 'character' : 'word') + ' in reasonable time. Compare by line instead.'));
      return;
    }
    if (last.identical) {
      out.replaceChildren(h('p', { class: 'df__pane' }, a.value || b.value ? 'The two texts are the same.' : 'Paste two texts to compare them.'));
      return;
    }
    if (last.rows) {
      let rows: Row[] = changesOnly.input.checked ? collapseRows(last.rows, 3) : last.rows;
      if (rows.length > MAX_ROWS) { note.textContent = `Showing the first ${MAX_ROWS.toLocaleString('en-US')} of ${rows.length.toLocaleString('en-US')} lines. The .diff download covers everything.`; rows = rows.slice(0, MAX_ROWS); }
      const grid = h('div', { class: `df__grid df__grid--${view}` });
      const cells: Node[] = [];
      for (const r of rows) {
        if (r.kind === 'skip') { cells.push(h('span', { class: 'df__skip' }, `${r.skipped} unchanged ${r.skipped === 1 ? 'line' : 'lines'}`)); continue; }
        if (view === 'side') {
          const lc = r.kind === 'add' ? 'is-empty' : r.kind === 'same' ? '' : 'is-del';
          const rc = r.kind === 'del' ? 'is-empty' : r.kind === 'same' ? '' : 'is-add';
          cells.push(h('span', { class: 'df__n' }, r.l ?? ''), h('span', { class: lc }, r.left !== undefined ? segsTo(r.left, 'l') : ''),
            h('span', { class: 'df__n' }, r.r ?? ''), h('span', { class: rc }, r.right !== undefined ? segsTo(r.right, 'r') : ''));
        } else {
          if (r.kind === 'same') cells.push(h('span', { class: 'df__n' }, r.l ?? ''), h('span', { class: 'df__n' }, r.r ?? ''), h('span', { class: 'df__sign' }, ' '), h('span', null, segsTo(r.left!, 'both')));
          if (r.kind === 'del' || r.kind === 'mod') cells.push(h('span', { class: 'df__n is-del' }, r.l ?? ''), h('span', { class: 'df__n is-del' }, ''), h('span', { class: 'df__sign is-del' }, '-'), h('span', { class: 'is-del' }, segsTo(r.left!, 'l')));
          if (r.kind === 'add' || r.kind === 'mod') cells.push(h('span', { class: 'df__n is-add' }, ''), h('span', { class: 'df__n is-add' }, r.r ?? ''), h('span', { class: 'df__sign is-add' }, '+'), h('span', { class: 'is-add' }, segsTo(r.right!, 'r')));
        }
      }
      grid.append(...cells);
      out.replaceChildren(grid);
      return;
    }
    if (last.segs && last.inline) {
      if (view === 'side') out.replaceChildren(h('div', { class: 'df__panes' }, h('div', { class: 'df__pane', 'aria-label': 'Original' }, segsTo(last.segs[0], 'l')), h('div', { class: 'df__pane', 'aria-label': 'Changed' }, segsTo(last.segs[1], 'r'))));
      else out.replaceChildren(h('div', { class: 'df__pane' }, segsTo(last.inline, 'both')));
    }
  }

  async function compare() {
    ctrl?.abort();
    ctrl = new AbortController();
    const unitWord = unit === 'lines' ? 'lines' : unit === 'words' ? 'words' : 'characters';
    summary.textContent = 'Comparing';
    try {
      const input: DiffInput = { a: a.value, b: b.value, unit, ignoreCase: ci.input.checked, ignoreWhitespace: ws.input.checked, nameA, nameB };
      last = await runJob<DiffOutput>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), input, { signal: ctrl.signal });
      const s = last.stats;
      summary.replaceChildren(
        h('span', { class: 'df__add' }, `+${s.added.toLocaleString('en-US')} ${unitWord} added`),
        h('span', { class: 'df__del' }, `-${s.removed.toLocaleString('en-US')} removed`),
        h('span', { class: 'muted' }, `${s.same.toLocaleString('en-US')} unchanged`),
      );
      if (last.identical) summary.textContent = a.value || b.value ? 'No differences.' : '';
      dlPatch.disabled = copyPatch.disabled = last.identical;
      paint();
    } catch (e) {
      if (!isAbort(e)) { summary.textContent = ''; ctx.error(e instanceof Error ? e.message : String(e)); }
    }
  }
  const schedule = debounce(() => void compare(), 200);
  a.addEventListener('input', schedule);
  b.addEventListener('input', schedule);

  const swap = button('Swap', () => { [a.value, b.value] = [b.value, a.value]; [nameA, nameB] = [nameB, nameA]; schedule(); }, 'ghost', { class: 'btn--sm' });
  const sample = button('Try an example', () => { a.value = SAMPLE_A; b.value = SAMPLE_B; nameA = 'list-v1.txt'; nameB = 'list-v2.txt'; ctx.error(null); schedule(); announce('Example loaded.'); }, 'ghost', { class: 'btn--sm' });

  root.append(
    h('div', { class: 'split df__inputs' },
      h('div', { class: 'stack' }, field('Original', a), h('div', { class: 'tx__bar' }, fileButton({ label: 'Open original', accept: ACCEPT, onFiles: loadA, onReject: reject }))),
      h('div', { class: 'stack' }, field('Changed', b), h('div', { class: 'tx__bar' }, fileButton({ label: 'Open changed', accept: ACCEPT, onFiles: loadB, onReject: reject }))),
    ),
    h('div', { class: 'tx__bar' }, sample, swap),
    h('div', { class: 'tx__opts' }, labelled('Compare by', unitSeg), labelled('View', viewSeg), ci, ws, changesOnly),
    summary, out, note,
    h('div', { class: 'tx__bar' }, dlPatch, copyPatch),
  );
  if (ctx.initialFiles[0]) void loadA([ctx.initialFiles[0]]);
  if (ctx.initialFiles[1]) void loadB([ctx.initialFiles[1]]);
  void compare();
}
