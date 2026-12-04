import type { ToolContext } from '../../kit/types';
import { h, button, progress, announce } from '../../kit/dom';
import { formatBytes, formatDuration, plural } from '../../kit/format';
import { runJob, isAbort } from '../../kit/job';
import { css, folderPicker, hasDirPicker, tag, CLEANER_LINE, type PickedFolder } from '../diskdebt/mackit';
import { findHeavy, rowsFor, countDirs, HEAVY_NAMES, HEAVY_WHAT, type DirNode } from './logic';
import type { WalkInput, WalkOutput } from './worker';

const CSS = `
.fs-strip { display: flex; height: 44px; border-radius: 8px; overflow: hidden; border: 1px solid var(--rule); background: var(--paper-2); }
.fs-strip span { min-width: 2px; border-right: 2px solid var(--card); background: var(--ink-2); }
.fs-strip span:nth-child(2n) { background: var(--muted); }
.fs-strip span.is-hot { background: var(--amber); }
.fs-strip span:last-child { border-right: 0; }
.fs-crumbs { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; font: 400 14px/1.4 var(--mono); }
.fs-crumbs button { border: 0; background: none; color: var(--amber-text); font: inherit; cursor: pointer; padding: 6px 4px; min-height: 36px; text-decoration: underline; text-underline-offset: 3px; }
.fs-crumbs span[aria-current] { padding: 6px 4px; color: var(--ink); font-weight: 600; }
.fs-rows { list-style: none; margin: 0; padding: 0; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); }
.fs-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(80px, 30%) 84px; gap: 12px; align-items: center; padding: 8px 12px; min-height: 48px; border-bottom: 1px solid var(--rule); font-size: 14.5px; }
.fs-row:last-child { border-bottom: 0; }
.fs-row__name { display: flex; align-items: center; gap: 8px; min-width: 0; }
.fs-row__name > span, .fs-row__name > button { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fs-row__name button { border: 0; background: none; padding: 0; min-height: 36px; font: inherit; color: var(--ink); cursor: pointer; text-align: left; text-decoration: underline; text-decoration-color: var(--rule-strong); text-underline-offset: 3px; }
.fs-row__name button:hover { text-decoration-color: var(--ink); }
.fs-row__size { font: 500 13.5px/1 var(--mono); text-align: right; white-space: nowrap; }
.fs-row.is-files .fs-row__name { color: var(--muted); }
@media (max-width: 560px) { .fs-row { grid-template-columns: minmax(0, 1fr) 76px; } .fs-row .mk-bar { grid-column: 1 / -1; grid-row: 2; } }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const prog = progress();
  let ctrl: AbortController | null = null;
  let path: DirNode[] = [];
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const results = h('div', { class: 'stack', hidden: true, style: 'gap:20px' });

  const picker = folderPicker({ onPick: (p) => run(p), onError: (m) => ctx.error(m) });
  const native = hasDirPicker();
  const intro = h('section', { class: 'panel stack', 'aria-label': 'Choose a folder' },
    h('p', { style: 'max-width:64ch' }, 'Pick a folder, like your projects folder, to see what takes the space. Folders that developer tools rebuild by themselves are marked.'),
    h('div', { class: 'row' }, picker.el, cancel),
    h('p', { class: 'muted', style: 'font-size:14px;max-width:64ch', 'data-picker-note': '' }, native
      ? 'Your browser opens the folder read-only and this page adds up the sizes in a background worker. Nothing leaves your device.'
      : 'This browser has no fast folder access, so it lists every file first, which is slower for big folders. Pick a project folder rather than your whole home folder. Nothing leaves your device.'),
    h('p', { class: 'muted', style: 'font-size:13px' }, `Marked as rebuildable: ${HEAVY_NAMES.join(', ')}.`),
    prog.el);

  async function run(p: PickedFolder) {
    ctx.reset(); ctx.error(null);
    ctrl = new AbortController(); cancel.hidden = false; prog.busy('Reading the folder');
    let input: WalkInput;
    if (p.kind === 'handle') input = { kind: 'handle', handle: p.handle };
    else {
      const paths: string[] = new Array(p.files.length);
      const sizes: number[] = new Array(p.files.length);
      p.files.forEach((f, i) => { paths[i] = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name; sizes[i] = f.size; });
      input = { kind: 'list', name: p.name, paths, sizes };
    }
    try {
      const out = await runJob<WalkOutput>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), input, {
        signal: ctrl.signal, onProgress: (v, label) => (v < 0 ? prog.busy(label) : prog.set(v, label)),
      });
      if (!out.root.files) { ctx.error(`${p.name} has no files this browser can read.`); results.hidden = true; return; }
      path = [out.root];
      paint(out);
    } catch (e) {
      if (!isAbort(e)) ctx.error(`The folder could not be read: ${e instanceof Error ? e.message : String(e)}`);
    } finally { prog.hide(); cancel.hidden = true; ctrl = null; }
  }

  const listSlot = h('div', { class: 'stack' });
  function paint(out: WalkOutput) {
    const t = out.root;
    const heavy = findHeavy(t);
    const heavyBytes = heavy.reduce((n, x) => n + x.size, 0);
    const dirs = countDirs(t);
    results.hidden = false;
    results.replaceChildren(
      h('div', { class: 'stat-row' },
        h('div', { class: 'stat' }, h('span', null, 'Folder size'), h('b', { 'data-total': '' }, formatBytes(t.size))),
        h('div', { class: 'stat' }, h('span', null, 'Files'), h('b', null, t.files.toLocaleString('en-US'))),
        h('div', { class: 'stat' }, h('span', null, 'Folders'), h('b', null, dirs.toLocaleString('en-US'))),
        h('div', { class: 'stat' }, h('span', null, 'Rebuildable'), h('b', { 'data-heavy': '' }, formatBytes(heavyBytes)))),
      h('section', { class: 'stack', 'aria-labelledby': 'fs-big' }, h('h2', { class: 'mk-h3', id: 'fs-big' }, 'Biggest folders'), listSlot),
      heavySection(heavy, heavyBytes),
      out.skipped ? h('p', { class: 'muted', style: 'font-size:14px' }, `${plural(out.skipped, 'item')} could not be read (permissions) and are not counted.`) : null,
    );
    paintLevel();
    ctx.statement({
      title: 'Folder sizes statement',
      lines: [
        ...rowsFor(t).filter((r) => r.kind === 'dir').slice(0, 5).map((r) => ({ label: `${r.name}/`, value: formatBytes(r.size) })),
        { label: `Rebuildable (${heavy.length})`, value: formatBytes(heavyBytes) },
        { label: 'Files', value: t.files.toLocaleString('en-US') },
      ],
      total: { label: 'FOLDER SIZE', value: formatBytes(t.size) },
      note: `${t.name}, added up in ${formatDuration(out.ms)}.`,
    });
    announce(`${t.name} is ${formatBytes(t.size)}. ${formatBytes(heavyBytes)} is in rebuildable folders.`);
  }

  function paintLevel() {
    const node = path[path.length - 1];
    const rows = rowsFor(node);
    const crumbs = h('nav', { class: 'fs-crumbs', 'aria-label': 'Folder path' }, path.map((n, i) => [
      i ? h('span', { 'aria-hidden': 'true' }, '/') : null,
      i === path.length - 1 ? h('span', { 'aria-current': 'location' }, n.name) : h('button', { type: 'button', onclick: () => { path = path.slice(0, i + 1); paintLevel(); } }, n.name),
    ]));
    const strip = h('div', { class: 'fs-strip', role: 'img', 'aria-label': `Share of ${node.name} by folder: ${rows.slice(0, 5).map((r) => `${r.name} ${Math.round(r.share * 100)}%`).join(', ')}` },
      rows.filter((r) => r.share >= 0.01).slice(0, 12).map((r) => h('span', { class: r.heavy ? 'is-hot' : '', style: `flex:${r.share} 0 0`, title: `${r.name}: ${formatBytes(r.size)}` })));
    const list = h('ul', { class: 'fs-rows', 'aria-label': `Contents of ${node.name}` }, rows.slice(0, 60).map((r) => {
      const label = r.kind === 'dir' && r.node && r.node.children.length
        ? h('button', { type: 'button', onclick: () => { path = [...path, r.node!]; paintLevel(); announce(`Opened ${r.name}`); } }, r.name)
        : h('span', null, r.name);
      return h('li', { class: `fs-row${r.kind !== 'dir' ? ' is-files' : ''}` },
        h('span', { class: 'fs-row__name' }, label, r.heavy ? tag('look', 'rebuildable') : null),
        h('div', { class: 'mk-bar', 'aria-hidden': 'true' }, h('span', { class: r.heavy ? 'is-hot' : '', style: `width:${Math.max(0.5, r.share * 100)}%` })),
        h('span', { class: 'fs-row__size' }, formatBytes(r.size)));
    }));
    listSlot.replaceChildren(crumbs, strip, list, rows.length > 60 ? h('p', { class: 'muted' }, `and ${rows.length - 60} smaller items`) : '');
  }

  function heavySection(heavy: ReturnType<typeof findHeavy>, total: number): HTMLElement {
    if (!heavy.length) return h('p', { class: 'notice' }, 'No rebuildable folders found here.');
    return h('section', { class: 'stack', 'aria-labelledby': 'fs-heavy' },
      h('h2', { class: 'mk-h3', id: 'fs-heavy' }, `Rebuildable folders: ${formatBytes(total)} in ${plural(heavy.length, 'folder')}`),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, h('th', null, 'Folder'), h('th', null, 'What it is'), h('th', { style: 'text-align:right' }, 'Size'))),
        h('tbody', null, heavy.slice(0, 100).map((x) => h('tr', null,
          h('td', { class: 'mono', style: 'word-break:break-all;font-size:13px' }, x.path),
          h('td', { style: 'font-size:13.5px;color:var(--ink-2)' }, HEAVY_WHAT[x.name] || ''),
          h('td', { class: 'mono', style: 'text-align:right;white-space:nowrap' }, formatBytes(x.size))))))),
      h('p', { class: 'muted', style: 'font-size:14px' }, 'Marked by folder name only. Before deleting one, check it really is build output: a folder called build or dist can hold hand-written files in some projects.'),
      h('p', { class: 'notice' }, CLEANER_LINE));
  }

  root.append(css('folder-sizes', CSS), intro, results);
}
