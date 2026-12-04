import type { ToolContext } from '../../kit/types';
import { h, dropZone, button, progress, announce } from '../../kit/dom';
import { engineGate, fetchWithProgress } from '../../kit/engine';
import { formatBytes } from '../../kit/format';
import { mimeForExt, extOf } from '../../kit/files';
import { flatten, formatLabel, safePath, sortListed, withTimeout, looksLikeArchive, type Listed } from './logic';

interface Reader {
  hasEncryptedData(): Promise<boolean | null>;
  getFilesArray(): Promise<{ file: { name: string; size: number } | null; path: string }[]>;
  extractSingleFile(path: string): Promise<File>;
  extractFiles(): Promise<Record<string, unknown>>;
  close(): Promise<void>;
}
interface ArchiveApi { init(o: { workerUrl: string }): void; open(f: File): Promise<Reader> }

const BASE = '/engines/libarchive/';
const CSS = `
.ev-arc .ev-arc-dir { color: var(--muted); }
.ev-arc .ev-arc-name { word-break: break-all; }
.ev-arc td.num, .ev-arc th.num { text-align: right; font-family: var(--mono); white-space: nowrap; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let api: ArchiveApi | null = null;
  let pending: File | null = null;
  let current: { file: File; list: Listed[] } | null = null;
  const out = h('div', { class: 'stack', style: 'gap:14px' });
  const waiting = h('p', { class: 'notice', hidden: true });
  const prog = progress();

  const gate = engineGate('libarchive', 1.1, async (onProgress) => {
    await fetchWithProgress(`${BASE}libarchive.wasm`, (p) => onProgress(p * 0.9, 'Downloading libarchive'));
    await fetchWithProgress(`${BASE}worker-bundle.js`);
    const mod = await import('libarchive.js') as unknown as { Archive: ArchiveApi };
    mod.Archive.init({ workerUrl: `${BASE}worker-bundle.js` });
    api = mod.Archive;
    onProgress(1, 'Ready');
  });
  gate.ready.then(() => { waiting.hidden = true; if (pending) { const f = pending; pending = null; open(f); } });

  const drop = dropZone({
    accept: ctx.meta.accepts, label: 'Drop a RAR, 7z or TAR archive', hint: 'or click to choose. It is opened on your device.',
    onFiles: (f) => take(f[0]),
    onReject: (bad) => ctx.error(`${bad[0].name} is not an archive this tool opens. It opens RAR, 7z, TAR, GZ, BZ2, XZ, ZIP and ISO files.`),
  });

  function take(f: File) {
    if (api) { open(f); return; }
    pending = f; ctx.error(null); waiting.hidden = false;
    waiting.textContent = `${f.name} is ready to open. Download the archive engine above first (about 1.1 MB, once).`;
  }

  const openReader = async (file: File) => withTimeout(api!.open(file), 30_000, 'The archive engine did not respond.');

  async function open(file: File) {
    ctx.reset(); out.replaceChildren(); current = null;
    prog.busy(`Opening ${file.name}`);
    let reader: Reader | null = null;
    try {
      const head = new Uint8Array(await file.slice(0, 0x8010).arrayBuffer());
      if (!looksLikeArchive(head)) { ctx.error(`${file.name} is not a ${formatLabel(file.name)} archive. Its first bytes do not match any archive format this tool opens, so it may be damaged or renamed.`); return; }
      reader = await openReader(file);
      if (await reader.hasEncryptedData()) { ctx.error(`${file.name} is password protected. This tool can not open encrypted archives yet.`); return; }
      const raw = await withTimeout(reader.getFilesArray(), 30_000, 'Listing timed out.');
      const list = sortListed(raw.filter((x) => x.file).map((x) => ({ path: x.path, name: x.file!.name, size: x.file!.size })));
      if (!list.length) { ctx.error(`No files were found in ${file.name}. It may be damaged, empty, or not really a ${formatLabel(file.name)} archive.`); return; }
      current = { file, list };
      paint();
      announce(`${file.name} has ${list.length} ${list.length === 1 ? 'file' : 'files'}.`);
    } catch {
      ctx.error(`${file.name} could not be opened. It may be damaged, cut short, or not really a ${formatLabel(file.name)} archive.`);
    } finally {
      prog.hide();
      reader?.close().catch(() => undefined);
    }
  }

  function paint() {
    if (!current) return;
    const { file, list } = current;
    const total = list.reduce((n, e) => n + e.size, 0);
    const folders = new Set(list.map((e) => e.path).filter(Boolean));
    out.replaceChildren(
      h('div', { class: 'stat-row' },
        h('div', { class: 'stat' }, h('span', null, 'Format'), h('b', null, formatLabel(file.name))),
        h('div', { class: 'stat' }, h('span', null, 'Files'), h('b', { 'data-count': '' }, String(list.length))),
        h('div', { class: 'stat' }, h('span', null, 'Folders'), h('b', null, String(folders.size))),
        h('div', { class: 'stat' }, h('span', null, 'Unpacked'), h('b', null, formatBytes(total)))),
      h('div', { class: 'row' }, button(`Extract all (${list.length})`, () => extractAll())),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('caption', { class: 'sr-only' }, `Contents of ${file.name}`),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Name'), h('th', { scope: 'col', class: 'num' }, 'Size'), h('th', { scope: 'col', class: 'num' }, h('span', { class: 'sr-only' }, 'Action')))),
        h('tbody', null, list.map((e) => h('tr', { 'data-entry': `${e.path}${e.name}` },
          h('td', { class: 'ev-arc-name' }, h('span', { class: 'ev-arc-dir' }, e.path), e.name),
          h('td', { class: 'num' }, formatBytes(e.size)),
          h('td', { class: 'num' }, button('Extract', () => extractOne(e), 'ghost', { class: 'btn--sm', 'aria-label': `Extract ${e.path}${e.name}` }))))))),
    );
  }

  function finish(files: File[], t0: number) {
    const bytes = files.reduce((n, f) => n + f.size, 0);
    ctx.emitResult({ files, summary: files.length === 1 ? `Extracted ${files[0].name} (${formatBytes(bytes)}).` : `Extracted ${files.length} files, ${formatBytes(bytes)} in all.` });
    ctx.statement({
      title: 'Archive statement',
      lines: [{ label: 'Archive', value: current!.file.name }, { label: 'Format', value: formatLabel(current!.file.name) }, { label: 'Archive size', value: formatBytes(current!.file.size) }, { label: 'Files out', value: String(files.length) }],
      total: { label: 'UNPACKED', value: formatBytes(bytes) },
      note: `Extracted on this device in ${Math.round(performance.now() - t0)} ms.`,
    });
  }

  async function extractOne(e: Listed) {
    if (!current) return;
    ctx.reset();
    const t0 = performance.now();
    prog.busy(`Extracting ${e.name}`);
    let reader: Reader | null = null;
    try {
      reader = await openReader(current.file);
      await reader.getFilesArray();
      const f = await withTimeout(reader.extractSingleFile(`${e.path}${e.name}`), 120_000, 'Extracting timed out.');
      finish([new File([f], e.name, { type: mimeForExt(extOf(e.name)) })], t0);
    } catch {
      ctx.error(`${e.name} could not be extracted. The archive may be damaged.`);
    } finally { prog.hide(); reader?.close().catch(() => undefined); }
  }

  async function extractAll() {
    if (!current) return;
    ctx.reset();
    const t0 = performance.now();
    prog.busy('Extracting all files');
    let reader: Reader | null = null;
    try {
      reader = await openReader(current.file);
      const tree = await withTimeout(reader.extractFiles(), 300_000, 'Extracting timed out.');
      const files = flatten(tree).map(({ path, file }) => { const p = safePath(path); return new File([file], p, { type: mimeForExt(extOf(p)) }); });
      if (!files.length) throw new Error('empty');
      finish(files, t0);
    } catch {
      ctx.error(`The files could not be extracted from ${current.file.name}. The archive may be damaged.`);
    } finally { prog.hide(); reader?.close().catch(() => undefined); }
  }

  root.append(h('style', null, CSS), h('div', { class: 'ev-arc stack', style: 'gap:16px' }, gate.el, drop, waiting, prog.el, out));
  if (ctx.initialFiles[0]) take(ctx.initialFiles[0]);
}
