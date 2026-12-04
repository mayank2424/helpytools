import type { ToolContext } from '../../kit/types';
import { h, dropZone, button, progress, announce } from '../../kit/dom';
import { runJob, isAbort } from '../../kit/job';
import { formatBytes } from '../../kit/format';
import { mimeForExt, extOf } from '../../kit/files';
import { listZip, baseOf, dirOf, safePath, supportedMethod, methodName, type ZipEntry } from './logic';
import type { UnzipInput, UnzipOutput } from './worker';

const CSS = `
.ev-unz .ev-unz-dir { color: var(--muted); }
.ev-unz .ev-unz-name { word-break: break-all; }
.ev-unz td.num, .ev-unz th.num { text-align: right; font-family: var(--mono); white-space: nowrap; }
.ev-unz .ev-unz-lock { font: 600 12px/1 var(--mono); color: var(--err); text-transform: uppercase; letter-spacing: 0.06em; }
@media (max-width: 640px) { .ev-unz .ev-unz-packed { display: none; } }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const out = h('div', { class: 'stack', style: 'gap:14px' });
  const prog = progress();
  let current: { file: File; entries: ZipEntry[] } | null = null;

  const drop = dropZone({
    accept: ctx.meta.accepts, label: 'Drop a .zip file', hint: 'or click to choose. It is opened on your device.',
    onFiles: (f) => open(f[0]),
    onReject: (bad) => ctx.error(`${bad[0].name} is not a .zip file. For RAR, 7z, TAR and GZ archives use the Open RAR and 7z files tool.`),
  });

  async function open(file: File) {
    ctx.reset(); out.replaceChildren(); current = null;
    let entries: ZipEntry[];
    try {
      entries = listZip(new Uint8Array(await file.arrayBuffer()));
    } catch {
      ctx.error(`${file.name} is not a readable zip file. It may be damaged, cut short, or a different kind of file with a .zip name.`);
      return;
    }
    current = { file, entries };
    const files = entries.filter((e) => !e.dir);
    const folders = new Set<string>();
    for (const e of entries) { let d = dirOf(e.name); while (d) { folders.add(d); d = dirOf(d.slice(0, -1)); } }
    const total = files.reduce((n, e) => n + e.size, 0);
    const locked = files.filter((e) => e.encrypted || e.method === 99);
    const odd = files.filter((e) => !e.encrypted && e.method !== 99 && !supportedMethod(e.method));
    const openable = files.filter((e) => !locked.includes(e) && !odd.includes(e));
    if (!files.length) { ctx.error(`${file.name} is an empty zip. There are no files inside.`); return; }
    if (!openable.length && locked.length) ctx.error('Every file in this zip is password protected. HelpyTools can not open encrypted zips yet.');
    const rows = files.map((e) => {
      const isLocked = locked.includes(e); const isOdd = odd.includes(e);
      return h('tr', { 'data-entry': e.name },
        h('td', { class: 'ev-unz-name' }, h('span', { class: 'ev-unz-dir' }, dirOf(e.name)), baseOf(e.name)),
        h('td', { class: 'num' }, formatBytes(e.size)),
        h('td', { class: 'num ev-unz-packed' }, formatBytes(e.compressedSize)),
        h('td', { class: 'num' }, isLocked ? h('span', { class: 'ev-unz-lock' }, 'Locked')
          : isOdd ? h('span', { class: 'muted', style: 'font-size:13px' }, methodName(e.method))
            : button('Extract', () => extract([e]), 'ghost', { class: 'btn--sm', 'aria-label': `Extract ${e.name}` })));
    });
    out.replaceChildren(...([
      h('div', { class: 'stat-row' },
        h('div', { class: 'stat' }, h('span', null, 'Files'), h('b', { 'data-count': '' }, String(files.length))),
        h('div', { class: 'stat' }, h('span', null, 'Folders'), h('b', null, String(folders.size))),
        h('div', { class: 'stat' }, h('span', null, 'Unpacked'), h('b', null, formatBytes(total))),
        h('div', { class: 'stat' }, h('span', null, 'Zip size'), h('b', null, formatBytes(file.size)))),
      locked.length && openable.length ? h('p', { class: 'notice' }, `${locked.length} ${locked.length === 1 ? 'file is' : 'files are'} password protected and can not be opened here.`) : null,
      odd.length ? h('p', { class: 'notice' }, `${odd.length} ${odd.length === 1 ? 'file uses' : 'files use'} a compression method this tool can not open (${methodName(odd[0].method)}). The Open RAR and 7z files tool can.`) : null,
      openable.length ? h('div', { class: 'row' }, button(`Extract all (${openable.length})`, () => extract(openable)), 'showDirectoryPicker' in window ? button('Extract to a folder', () => toFolder(openable), 'ghost') : null) : null,
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('caption', { class: 'sr-only' }, `Contents of ${file.name}`),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Name'), h('th', { scope: 'col', class: 'num' }, 'Size'), h('th', { scope: 'col', class: 'num ev-unz-packed' }, 'Packed'), h('th', { scope: 'col', class: 'num' }, h('span', { class: 'sr-only' }, 'Action')))),
        h('tbody', null, rows))),
    ] as (Node | null)[]).filter((n): n is Node => !!n));
    announce(`${file.name} has ${files.length} ${files.length === 1 ? 'file' : 'files'} in ${folders.size} ${folders.size === 1 ? 'folder' : 'folders'}.`);
  }

  async function unpack(list: ZipEntry[]): Promise<UnzipOutput['files']> {
    const data = await current!.file.arrayBuffer();
    const input: UnzipInput = { data, names: list.map((e) => e.name) };
    const res = await runJob<UnzipOutput>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), input, { transfer: [data], onProgress: (p, l) => prog.set(p, l) });
    return res.files;
  }

  async function extract(list: ZipEntry[]) {
    if (!current) return;
    ctx.reset();
    const t0 = performance.now();
    prog.busy('Extracting');
    try {
      const got = await unpack(list);
      const one = list.length === 1;
      const files = got.map((f) => { const n = one ? baseOf(f.name) : safePath(f.name); return new File([f.data as BlobPart], n, { type: mimeForExt(extOf(n)) }); });
      const bytes = files.reduce((n, f) => n + f.size, 0);
      ctx.emitResult({ files, summary: one ? `Extracted ${files[0].name} (${formatBytes(bytes)}).` : `Extracted ${files.length} files, ${formatBytes(bytes)} in all.` });
      ctx.statement({
        title: 'Unzip statement',
        lines: [{ label: 'Archive', value: current.file.name }, { label: 'Zip size', value: formatBytes(current.file.size) }, { label: 'Files out', value: String(files.length) }],
        total: { label: 'UNPACKED', value: formatBytes(bytes) },
        note: `Extracted on this device in ${Math.round(performance.now() - t0)} ms.`,
      });
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : 'The files could not be extracted.');
    } finally { prog.hide(); }
  }

  async function toFolder(list: ZipEntry[]) {
    type Dir = { getDirectoryHandle(n: string, o: { create: boolean }): Promise<Dir>; getFileHandle(n: string, o: { create: boolean }): Promise<{ createWritable(): Promise<{ write(d: BlobPart): Promise<void>; close(): Promise<void> }> }> };
    let dir: Dir;
    try { dir = await (window as unknown as { showDirectoryPicker(o: object): Promise<Dir> }).showDirectoryPicker({ mode: 'readwrite' }); } catch { return; }
    prog.busy('Writing files');
    try {
      const got = await unpack(list);
      for (const f of got) {
        const parts = safePath(f.name).split('/');
        let d = dir;
        for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true });
        const w = await (await d.getFileHandle(parts[parts.length - 1], { create: true })).createWritable();
        await w.write(f.data as BlobPart); await w.close();
      }
      announce(`Saved ${got.length} files to the folder you chose.`);
      ctx.error(null);
    } catch (e) {
      ctx.error(`The files could not be written to that folder${e instanceof Error && e.message ? `: ${e.message}` : ''}.`);
    } finally { prog.hide(); }
  }

  root.append(h('style', null, CSS), h('div', { class: 'ev-unz stack', style: 'gap:16px' }, drop, prog.el, out));
  if (ctx.initialFiles[0]) open(ctx.initialFiles[0]);
}
