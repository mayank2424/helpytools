import type { ToolContext } from '../../kit/types';
import { h, dropZone, button, announce } from '../../kit/dom';
import { formatBytes } from '../../kit/format';
import { detect, verdict, fixedName, hex, type Verdict } from './logic';

const CSS = `
.ev-ftd tr.is-bad td { background: var(--err-soft); }
.ev-ftd .ev-ftd-name { font-weight: 600; word-break: break-all; }
.ev-ftd .ev-ftd-mime, .ev-ftd .ev-ftd-hex { font: 400 12.5px/1.4 var(--mono); color: var(--muted); }
.ev-ftd .ev-ftd-hex { white-space: nowrap; }
.ev-ftd .ev-ftd-flag { font: 600 12px/1 var(--mono); letter-spacing: 0.06em; text-transform: uppercase; }
.ev-ftd tr.is-bad .ev-ftd-flag { color: var(--err); }
.ev-ftd .ev-ftd-ok { color: var(--ok); }
@media (max-width: 640px) { .ev-ftd .ev-ftd-hexcol { display: none; } }
`;

interface Row { file: File; v: Verdict; head: Uint8Array }

async function check(file: File): Promise<Row> {
  const head = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
  const tail = file.size > 65536 ? new Uint8Array(await file.slice(Math.max(0, file.size - 65558)).arrayBuffer()) : undefined;
  return { file, head, v: verdict(file.name, detect(head, tail, file.size)) };
}

export function mount(root: HTMLElement, ctx: ToolContext) {
  const out = h('div', { class: 'stack' });
  const drop = dropZone({ multiple: true, label: 'Drop files to identify', hint: 'or click to choose. Only the first and last 64 KB of each file are read, on your device.', onFiles: (f) => run(f) });

  async function run(files: File[]) {
    ctx.reset(); ctx.error(null);
    const t0 = performance.now();
    let rows: Row[];
    try { rows = await Promise.all(files.map(check)); } catch { ctx.error('One of the files could not be read. It may have been moved or deleted.'); return; }
    const bad = rows.filter((r) => r.v.mismatch);
    const unknown = rows.filter((r) => !r.v.kind);
    const table = h('table', { class: 'table' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'File'), h('th', { scope: 'col' }, 'Really is'), h('th', { scope: 'col', class: 'ev-ftd-hexcol' }, 'First bytes'), h('th', { scope: 'col' }, 'Extension check'))),
      h('tbody', null, rows.map((r) => h('tr', { class: r.v.mismatch ? 'is-bad' : '', 'data-file': r.file.name },
        h('td', null, h('div', { class: 'ev-ftd-name' }, r.file.name), h('div', { class: 'ev-ftd-mime' }, formatBytes(r.file.size))),
        h('td', null, h('div', { 'data-kind': '' }, r.v.kind ? r.v.kind.name : 'Unknown'), h('div', { class: 'ev-ftd-mime' }, r.v.kind ? r.v.kind.mime : 'application/octet-stream')),
        h('td', { class: 'ev-ftd-hexcol' }, h('span', { class: 'ev-ftd-hex' }, hex(r.head, 8) || 'none')),
        h('td', null, h('div', { class: `ev-ftd-flag${r.v.mismatch ? '' : ' ev-ftd-ok'}` }, r.v.mismatch ? 'Wrong extension' : r.v.kind ? 'OK' : 'Unknown'), h('div', { style: 'font-size:14px' }, r.v.message)),
      ))));
    const fix = bad.length ? button(`Download ${bad.length === 1 ? 'it' : `all ${bad.length}`} with the right extension`, () => {
      ctx.emitResult({ files: bad.map((r) => new File([r.file], fixedName(r.file.name, r.v.kind!), { type: r.v.kind!.mime })), summary: `Renamed ${bad.length} ${bad.length === 1 ? 'file' : 'files'} to match what ${bad.length === 1 ? 'it really is' : 'they really are'}.` });
    }, 'amber') : null;
    out.replaceChildren(...([
      h('div', { class: 'stat-row' },
        h('div', { class: 'stat' }, h('span', null, 'Files checked'), h('b', null, String(rows.length))),
        h('div', { class: 'stat' }, h('span', null, 'Wrong extension'), h('b', { 'data-mismatches': '' }, String(bad.length))),
        h('div', { class: 'stat' }, h('span', null, 'Not recognised'), h('b', null, String(unknown.length)))),
      bad.length ? h('p', { class: 'notice notice--err', style: 'color:var(--ink)' }, `${bad.length} ${bad.length === 1 ? 'file has' : 'files have'} an extension that does not match ${bad.length === 1 ? 'its' : 'their'} contents. Apps may refuse to open ${bad.length === 1 ? 'it' : 'them'}, and a file pretending to be something else can be a sign of trouble.`) : null,
      h('div', { class: 'table-wrap' }, table),
      fix ? h('div', { class: 'row' }, fix) : null,
    ] as (Node | null)[]).filter((n): n is Node => !!n));
    announce(`${rows.length} ${rows.length === 1 ? 'file' : 'files'} checked. ${bad.length} with a wrong extension.`);
    ctx.statement({
      title: 'File type check',
      lines: rows.slice(0, 8).map((r) => ({ label: r.file.name.length > 22 ? `${r.file.name.slice(0, 20)}..` : r.file.name, value: r.v.mismatch ? `really ${r.v.kind!.exts[0] || r.v.kind!.id}` : r.v.kind ? r.v.kind.id : 'unknown' })),
      total: { label: 'WRONG EXTENSIONS', value: String(bad.length) },
      note: `${rows.length} ${rows.length === 1 ? 'file' : 'files'} read in ${Math.round(performance.now() - t0)} ms.`,
    });
  }

  root.append(h('style', null, CSS), h('div', { class: 'ev-ftd stack', style: 'gap:16px' }, drop, out));
  if (ctx.initialFiles.length) run(ctx.initialFiles);
}
