import type { ToolContext } from '../../kit/types';
import { h, button, checkbox, segmented, dropZone, fileList, progress, debounce, announce } from '../../kit/dom';
import { formatBytes, formatDuration, plural } from '../../kit/format';
import { runJob, isAbort } from '../../kit/job';
import { css, textInput, valueRow, saveText } from '../json-formatter/devkit';
import { ALGOS, algoLabel, checksumText, hashesText, type Algo, type FileHashes, type Hashes } from './algos';

const CSS = `
.hg-algos { display: flex; flex-wrap: wrap; gap: 0 18px; }
.hg-list { display: flex; flex-direction: column; gap: 12px; }
.hg-list > .row { padding-bottom: 12px; border-bottom: 1px solid var(--rule); }
.hg-list > .row:last-child { border-bottom: 0; padding-bottom: 0; }
.hg-file h3 { font-size: 16px; word-break: break-all; }
`;

const EXAMPLE = 'The quick brown fox jumps over the lazy dog';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: 'text' | 'file' = ctx.initialFiles.length ? 'file' : 'text';
  const chosen = new Set<Algo>(ALGOS.map((a) => a.id));
  let upper = false;
  let textHashes: Hashes = {};
  let files: File[] = [];
  let results: FileHashes[] = [];
  let ctrl: AbortController | null = null;
  let seq = 0;

  const algoBoxes = h('div', { class: 'hg-algos', role: 'group', 'aria-label': 'Algorithms' }, ALGOS.map((a) => checkbox(a.label, true, (v) => {
    if (v) chosen.add(a.id); else chosen.delete(a.id);
    if (mode === 'text') runText(); else if (files.length) runFiles();
    if (mode === 'text') paintText();
  })));
  const upperBox = checkbox('Uppercase', false, (v) => { upper = v; paintText(); paintFiles(); });
  const modeSeg = segmented('Input', [{ value: 'text', label: 'Text' }, { value: 'file', label: 'File' }], mode, (v) => { mode = v as typeof mode; ctx.error(null); paintMode(); });

  // Text mode.
  const input = textInput('Text to hash', { rows: 6, placeholder: 'Type or paste text. Hashes update as you type.', example: () => EXAMPLE, onInput: () => schedule() });
  const textList = h('div', { class: 'hg-list', 'aria-live': 'off' });
  const textDl = button('Download hashes', () => saveText(hashesText(textHashes, order(), upper), 'hashes.txt'), 'ghost', { class: 'btn--sm', disabled: true });
  const textPanel = h('div', { class: 'stack' }, input.el,
    h('div', { class: 'panel stack' }, h('div', { class: 'dv-head' }, h('span', { class: 'label' }, 'Hashes'), textDl), textList));

  // File mode.
  const listSlot = h('div');
  const prog = progress();
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const fileOut = h('div', { class: 'stack' });
  const drop = dropZone({
    multiple: true, label: 'Drop files to hash', hint: 'Any type, any size. Or click to choose. Nothing is uploaded.',
    onFiles: (f) => { files = [...files, ...f]; ctx.error(null); runFiles(); },
  });
  const filePanel = h('div', { class: 'stack' }, drop, listSlot, h('div', { class: 'row' }, cancel), prog.el, fileOut);

  root.append(css('hash-generator', CSS),
    h('div', { class: 'toolbar' }, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Input'), modeSeg)),
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Algorithms'), h('div', { class: 'row', style: 'gap:0 18px' }, algoBoxes, upperBox)),
    textPanel, filePanel);

  const order = () => ALGOS.map((a) => a.id).filter((a) => chosen.has(a));
  const fmt = (v: string) => (upper ? v.toUpperCase() : v);

  function paintMode() {
    textPanel.hidden = mode !== 'text';
    filePanel.hidden = mode !== 'file';
  }

  const schedule = debounce(() => runText(), 100);
  async function runText() {
    const text = input.area.value;
    const my = ++seq;
    if (!text) { textHashes = {}; paintText(); return; }
    try {
      const { hashText } = await import('./logic');
      const r = await hashText(text, order());
      if (my !== seq || mode !== 'text') return;
      textHashes = r;
      ctx.error(null);
      paintText();
    } catch (e) {
      ctx.error(`Could not hash this text: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  function paintText() {
    const algos = order().filter((a) => textHashes[a]);
    textDl.disabled = !algos.length;
    if (!input.area.value) { textList.replaceChildren(h('p', { class: 'dv-empty' }, 'Type something or press Try an example to see its hashes.')); return; }
    if (!order().length) { textList.replaceChildren(h('p', { class: 'dv-empty' }, 'Pick at least one algorithm.')); return; }
    textList.replaceChildren(...algos.map((a) => { const r = valueRow(algoLabel(a)); r.set(fmt(textHashes[a]!)); return r.el; }));
  }

  async function runFiles() {
    ctrl?.abort();
    listSlot.replaceChildren(files.length ? fileList(files, (i) => { files.splice(i, 1); if (files.length) runFiles(); else { results = []; ctrl?.abort(); listSlot.replaceChildren(); paintFiles(); } }) : '');
    if (!files.length) return;
    if (!order().length) { ctx.error('Pick at least one algorithm.'); return; }
    ctx.reset();
    results = [];
    paintFiles();
    const my = (ctrl = new AbortController());
    cancel.hidden = false;
    const t0 = performance.now();
    const algos = order();
    try {
      results = await runJob<FileHashes[]>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), { files, algos }, {
        signal: my.signal, onProgress: (p, label) => prog.set(p, label),
      });
      paintFiles();
      const bytes = results.reduce((n, r) => n + r.size, 0);
      announce(`Hashed ${plural(results.length, 'file')}.`);
      ctx.statement({
        title: 'Hash statement',
        lines: [...results.slice(0, 6).map((r) => ({ label: r.name.length > 26 ? `${r.name.slice(0, 25)}...` : r.name, value: formatBytes(r.size) })),
          { label: 'Algorithms', value: algos.map(algoLabel).join(', ') }],
        total: { label: 'HASHED', value: formatBytes(bytes) },
        note: `Took ${formatDuration(performance.now() - t0)}.`,
      });
    } catch (e) {
      if (!isAbort(e)) ctx.error(`Could not hash the file: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      if (ctrl === my) { prog.hide(); cancel.hidden = true; }
    }
  }
  function paintFiles() {
    if (!results.length) { fileOut.replaceChildren(); return; }
    const algos = order();
    const dl = button('Download checksums', () => saveText(checksumText(results, algos, upper), results.length === 1 ? `${results[0].name}.checksums.txt` : 'checksums.txt'), '', { class: 'btn--sm' });
    fileOut.replaceChildren(h('div', { class: 'row' }, dl), ...results.map((r) => h('section', { class: 'panel stack hg-file', 'aria-label': `Hashes of ${r.name}` },
      h('h3', null, r.name, h('span', { class: 'muted mono', style: 'font-size:13px;font-weight:400' }, `  ${formatBytes(r.size)}`)),
      h('div', { class: 'hg-list' }, algos.filter((a) => r.hashes[a]).map((a) => { const v = valueRow(algoLabel(a)); v.set(fmt(r.hashes[a]!)); return v.el; })))));
  }

  paintMode();
  paintText();
  if (ctx.initialFiles.length) { files = [...ctx.initialFiles]; runFiles(); }
}
