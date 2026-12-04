import type { ToolContext } from '../../kit/types';
import { h, dropZone, fileList, button, progress, field, input, range, checkbox, announce } from '../../kit/dom';
import { pickFiles } from '../../kit/files';
import { runJob, isAbort } from '../../kit/job';
import { formatBytes, sizeChange } from '../../kit/format';
import { uniquePaths, archiveName, alreadyCompressed, levelLabel } from './logic';
import type { ZipInput } from './worker';

const pathOf = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let files: File[] = [...ctx.initialFiles];
  let level = 6;
  const listSlot = h('div');
  const count = h('p', { class: 'muted mono', style: 'font-size:13px' });
  const prog = progress();
  let ctrl: AbortController | null = null;
  const name = input({ value: 'archive', autocomplete: 'off' });
  const levelOut = h('output', { class: 'mono', style: 'font-size:14px' }, levelLabel(level));
  const levelInput = range(0, 9, 1, level, (v) => { level = v; levelOut.textContent = levelLabel(v); });
  levelInput.setAttribute('aria-valuetext', levelLabel(level));
  levelInput.addEventListener('input', () => levelInput.setAttribute('aria-valuetext', levelLabel(level)));
  const store = checkbox('Store photos, videos and archives as is (they are already compressed)', true);
  const go = button('Create zip', () => run());
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const add = (f: File[]) => { files = [...files, ...f]; ctx.error(null); paint(); };
  const drop = dropZone({ multiple: true, label: 'Drop files to zip', hint: 'or click to choose. Nothing is uploaded.', onFiles: add });
  const folder = button('Add a folder', async () => { const f = await pickFiles({ directory: true }); if (f.length) add(f); }, 'ghost', { class: 'btn--sm' });

  function paint() {
    listSlot.replaceChildren(files.length ? fileList(files, (i) => { files.splice(i, 1); paint(); }) : '');
    const total = files.reduce((n, f) => n + f.size, 0);
    count.textContent = files.length ? `${files.length} ${files.length === 1 ? 'file' : 'files'}, ${formatBytes(total)}` : '';
    go.disabled = !files.length;
  }

  async function run() {
    if (!files.length) { ctx.error('Add at least one file to zip.'); return; }
    ctx.reset();
    ctrl = new AbortController(); cancel.hidden = false; go.disabled = true;
    const t0 = performance.now();
    try {
      prog.busy('Reading files');
      const paths = uniquePaths(files.map(pathOf));
      const entries = await Promise.all(files.map(async (f, i) => ({ path: paths[i], data: await f.arrayBuffer(), mtime: f.lastModified || Date.now(), store: store.input.checked && alreadyCompressed(f.name) })));
      const before = entries.reduce((n, e) => n + e.data.byteLength, 0);
      const payload: ZipInput = { entries, level };
      const out = await runJob<Uint8Array>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), payload, {
        signal: ctrl.signal, onProgress: (p, label) => prog.set(p, label), transfer: entries.map((e) => e.data),
      });
      const file = new File([out as BlobPart], archiveName(name.value), { type: 'application/zip' });
      const ms = Math.round(performance.now() - t0);
      const change = sizeChange(before, file.size);
      ctx.emitResult({ files: [file], summary: `${entries.length} ${entries.length === 1 ? 'file' : 'files'} zipped: ${formatBytes(before)} to ${formatBytes(file.size)}${change ? `, ${change}` : ''}.` });
      ctx.statement({
        title: 'Zip statement',
        lines: [
          { label: 'Files', value: String(entries.length) },
          { label: 'Before', value: formatBytes(before) },
          { label: 'After', value: formatBytes(file.size) },
          { label: 'Level', value: levelLabel(level) },
        ],
        total: { label: 'CHANGE', value: change || 'same size' },
        note: `Zipped on this device in ${ms} ms.`,
      });
      announce(`Zip ready: ${file.name}, ${formatBytes(file.size)}.`);
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error && /memory|allocation/i.test(e.message) ? 'These files are too big to zip in this browser tab. Try fewer files at a time.' : `The zip could not be made: ${e instanceof Error ? e.message : String(e)}`);
    } finally { prog.hide(); cancel.hidden = true; go.disabled = !files.length; ctrl = null; }
  }

  root.append(h('div', { class: 'stack', style: 'gap:16px' },
    drop,
    h('div', { class: 'row' }, folder, count),
    listSlot,
    h('div', { class: 'panel grid-2' },
      field('Zip file name', name, 'The .zip ending is added for you.'),
      h('div', { class: 'stack', style: 'gap:6px' }, field('Compression level', levelInput), levelOut),
      store),
    h('div', { class: 'row' }, go, cancel), prog.el));
  paint();
}
