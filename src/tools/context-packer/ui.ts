import type { ToolContext } from '../../kit/types';
import { h, button, checkbox, select, segmented, field, input, textarea, debounce, announce, loader } from '../../kit/dom';
import { downloadFile } from '../../kit/download';
import { makeFile } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { folderPicker, type PickedFolder } from '../diskdebt/mackit';
import { fileButton } from '../json-formatter/devkit';
import { css, tokenizerPicker, tokenizerInfo, countTokens } from '../token-counter/aikit';
import { num } from '../token-counter/tokens';
import { planFiles, pack, looksBinary, ALWAYS_SKIP_DIRS, type Format, type PackFile } from './logic';

interface Src { path: string; file: File }

const CSS = `
.cp-files td:last-child, .cp-files th:last-child { text-align: right; }
.cp-files td { font: 400 13px/1.4 var(--mono); word-break: break-all; }
.cp-skip summary { cursor: pointer; font-size: 14px; color: var(--ink-2); min-height: 32px; }
.cp-skip ul { margin: 6px 0 0; padding-left: 18px; font: 400 13px/1.6 var(--mono); color: var(--muted); word-break: break-all; max-height: 260px; overflow: auto; }
.cp-out { min-height: 260px; }
`;

type Handle = { kind: 'file' | 'directory'; name: string; entries?(): AsyncIterable<[string, Handle]>; getFile?(): Promise<File> };
type FsEntry = { isFile: boolean; isDirectory: boolean; name: string; file?(cb: (f: File) => void, err: (e: unknown) => void): void; createReader?(): { readEntries(cb: (e: FsEntry[]) => void, err: (e: unknown) => void): void } };

async function walkHandle(dir: Handle, prefix: string, out: Src[]) {
  for await (const [name, child] of dir.entries!()) {
    const path = prefix ? `${prefix}/${name}` : name;
    if (child.kind === 'directory') { if (!ALWAYS_SKIP_DIRS.has(name)) await walkHandle(child, path, out); }
    else out.push({ path, file: await child.getFile!() });
  }
}

async function walkEntry(e: FsEntry, prefix: string, out: Src[]) {
  const path = prefix ? `${prefix}/${e.name}` : e.name;
  if (e.isFile) { out.push({ path, file: await new Promise<File>((res, rej) => e.file!(res, rej)) }); return; }
  if (!e.isDirectory || ALWAYS_SKIP_DIRS.has(e.name)) return;
  const reader = e.createReader!();
  for (;;) {
    const batch = await new Promise<FsEntry[]>((res, rej) => reader.readEntries(res, rej));
    if (!batch.length) break;
    for (const c of batch) await walkEntry(c, path, out);
  }
}

export function mount(root: HTMLElement, ctx: ToolContext) {
  let name = 'project';
  let sources: Src[] = [];
  let format: Format = 'markdown';
  let packed = '';
  let seq = 0;

  const gi = checkbox('Honour .gitignore files', true, () => later());
  const locks = checkbox('Skip lockfiles', true, () => later());
  const tree = checkbox('Include a file tree', true, () => later());
  const maxSel = select([{ value: '131072', label: '128 KB' }, { value: '524288', label: '512 KB' }, { value: '2097152', label: '2 MB' }, { value: '0', label: 'No limit' }], '524288', () => later());
  const extra = textarea({ rows: 3, placeholder: '*.test.ts\ndocs/'});
  extra.addEventListener('input', () => later());
  const budget = input({ type: 'number', min: '0', step: '1000', value: '200000', inputmode: 'numeric' });
  budget.addEventListener('input', () => later());
  const fmt = segmented('Output format', [{ value: 'markdown', label: 'Markdown' }, { value: 'xml', label: 'XML tags' }], format, (v) => { format = v as Format; later(); });
  const picker = tokenizerPicker(() => later());

  const status = h('div', { class: 'stack', 'aria-live': 'polite' });
  const stats = h('div', { class: 'stat-row', role: 'group', 'aria-label': 'Packed totals' });
  const table = h('div', { class: 'table-wrap' });
  const skipped = h('div');
  const out = textarea({ readonly: true, class: 'textarea dv-out cp-out', rows: 14, placeholder: 'The packed text appears here.' });
  const copyBtn = button('Copy', async () => {
    const { copyText } = await import('../../kit/download');
    copyBtn.textContent = (await copyText(packed)) ? 'Copied' : 'Press Cmd+C to copy';
    setTimeout(() => (copyBtn.textContent = 'Copy'), 1400);
  }, 'ghost', { class: 'btn--sm' });
  const dlBtn = button('Download', () => downloadFile(makeFile(packed, `${name}-context.${format === 'xml' ? 'xml' : 'md'}`, format === 'xml' ? 'application/xml' : 'text/markdown')), 'ghost', { class: 'btn--sm' });
  copyBtn.disabled = dlBtn.disabled = true;
  out.id = 'cp-out';

  const take = (list: Src[], rootName: string) => {
    ctx.error(null);
    if (!list.length) { ctx.error('No files were found there. Choose a folder that holds text or code files.'); return; }
    name = rootName || 'project'; sources = list; run();
  };
  const fromFiles = (files: File[]) => {
    const rel = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
    const first = rel(files[0]);
    const hasRoot = first.includes('/') && files.every((f) => rel(f).split('/')[0] === first.split('/')[0]);
    const rootName = hasRoot ? first.split('/')[0] : 'files';
    take(files.map((f) => ({ path: hasRoot ? rel(f).split('/').slice(1).join('/') : rel(f), file: f })), rootName);
  };
  const folder = folderPicker({
    label: 'Choose a folder',
    onError: (m) => ctx.error(m),
    onPick: async (p: PickedFolder) => {
      if (p.kind === 'files') { fromFiles(p.files); return; }
      status.replaceChildren(loader('the folder', 'Reading file names. Nothing is uploaded.'));
      const list: Src[] = [];
      try { await walkHandle(p.handle as Handle, '', list); } catch (e) { status.replaceChildren(); ctx.error(`The folder could not be read: ${e instanceof Error ? e.message : String(e)}`); return; }
      take(list, p.name);
    },
  });
  const filesBtn = fileButton('Choose files', undefined, () => {}, true, (fs) => fromFiles(fs));

  const zone = h('div', { class: 'drop', 'data-drop': '' },
    h('p', { class: 'drop__label' }, 'Drop a project folder or files here'),
    h('p', { class: 'drop__hint' }, 'It is read in this tab. Nothing is uploaded.'),
    h('div', { class: 'row', style: 'justify-content:center' }, folder.el, filesBtn));
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('is-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('is-over'));
  zone.addEventListener('drop', async (e) => {
    e.preventDefault(); zone.classList.remove('is-over');
    const items = Array.from(e.dataTransfer?.items || []);
    const entries = items.map((i) => (i as DataTransferItem & { webkitGetAsEntry?(): FsEntry | null }).webkitGetAsEntry?.()).filter(Boolean) as FsEntry[];
    if (entries.length === 1 && entries[0].isDirectory) {
      const list: Src[] = [];
      status.replaceChildren(loader('the folder', 'Reading file names. Nothing is uploaded.'));
      const dir = entries[0];
      const reader = dir.createReader!();
      try {
        for (;;) {
          const batch = await new Promise<FsEntry[]>((res, rej) => reader.readEntries(res, rej));
          if (!batch.length) break;
          for (const c of batch) await walkEntry(c, '', list);
        }
      } catch { ctx.error('The dropped folder could not be read. Try Choose a folder instead.'); status.replaceChildren(); return; }
      take(list, dir.name);
    } else if (entries.some((x) => x.isDirectory)) {
      const list: Src[] = [];
      for (const en of entries) await walkEntry(en, '', list);
      take(list, 'files');
    } else fromFiles(Array.from(e.dataTransfer?.files || []));
  });

  async function run() {
    if (!sources.length) return;
    const my = ++seq;
    ctx.error(null);
    const model = picker.get();
    if (!picker.isReady()) { status.replaceChildren(h('p', { class: 'ai-note' }, 'Download the tokenizer above to count tokens, or pick the estimate.')); return; }
    status.replaceChildren(loader('your files', 'Reading and counting. Nothing is uploaded.'));
    const ignores: Record<string, string> = {};
    for (const s of sources) {
      const parts = s.path.split('/');
      if (parts[parts.length - 1] === '.gitignore') ignores[parts.slice(0, -1).join('/')] = await s.file.text();
    }
    const plan = planFiles(sources.map((s) => ({ path: s.path, size: s.file.size })), ignores, { gitignore: gi.input.checked, lockfiles: locks.input.checked, maxBytes: Number(maxSel.value), extra: extra.value });
    const byPath = new Map(sources.map((s) => [s.path, s.file]));
    const files: PackFile[] = [];
    const skip = [...plan.skipped];
    for (const p of plan.include) {
      const buf = new Uint8Array(await byPath.get(p)!.arrayBuffer());
      if (looksBinary(buf)) { skip.push({ path: p, reason: 'binary' }); continue; }
      files.push({ path: p, text: new TextDecoder().decode(buf), tokens: 0 });
    }
    if (my !== seq) return;
    let counts: number[];
    try { counts = await countTokens(model, files.map((f) => f.text)); } catch (e) { status.replaceChildren(); ctx.error(`Counting failed: ${e instanceof Error ? e.message : String(e)}`); return; }
    if (my !== seq) return;
    files.forEach((f, i) => (f.tokens = counts[i]));
    const label = model === 'estimate' ? 'tokens, estimated' : 'tokens';
    packed = pack(name, files, format, { tree: tree.input.checked, tokenLabel: format === 'xml' ? 'tokens' : label });
    const [total] = await countTokens(model, [packed]);
    if (my !== seq) return;
    out.value = packed.length > 2_000_000 ? `${packed.slice(0, 2_000_000)}\n\n[Preview cut at 2,000,000 characters. Copy and Download include everything.]` : packed;
    copyBtn.disabled = dlBtn.disabled = !files.length;
    const limit = Number(budget.value) || 0;
    const tokLabel = model === 'estimate' ? 'Tokens, estimated' : `Tokens, ${tokenizerInfo(model).short}`;
    stats.replaceChildren(
      h('div', { class: 'stat' }, h('span', null, 'Files in'), h('b', { 'data-files': '' }, num(files.length))),
      h('div', { class: 'stat' }, h('span', null, 'Left out'), h('b', { 'data-skipped': '' }, num(skip.length))),
      h('div', { class: 'stat' }, h('span', null, tokLabel), h('b', { 'data-total': '' }, num(total))),
      h('div', { class: 'stat' }, h('span', null, 'Size'), h('b', null, formatBytes(new Blob([packed]).size))));
    const msgs: HTMLElement[] = [];
    if (!files.length) msgs.push(h('p', { class: 'notice notice--err' }, 'Every file was left out. Loosen the rules above, or choose a folder with text files.'));
    if (limit && total > limit) {
      const big = [...files].sort((a, b) => b.tokens - a.tokens).slice(0, 3).map((f) => `${f.path} (${num(f.tokens)})`).join(', ');
      msgs.push(h('p', { class: 'notice', 'data-over': '', style: 'border-color:var(--amber);background:var(--amber-soft);color:var(--amber-text)' },
        `This is ${num(total)} tokens, ${num(total - limit)} over your budget of ${num(limit)}. The biggest files: ${big}. Add ignore patterns to trim it.`));
    }
    status.replaceChildren(...msgs);
    const sorted = [...files].sort((a, b) => b.tokens - a.tokens);
    table.replaceChildren(h('table', { class: 'table cp-files', 'aria-label': 'Files in the pack, largest first' },
      h('thead', null, h('tr', null, h('th', null, 'File'), h('th', null, model === 'estimate' ? 'Tokens (est.)' : 'Tokens'))),
      h('tbody', null, sorted.slice(0, 200).map((f) => h('tr', null, h('td', null, f.path), h('td', null, num(f.tokens)))))),
      sorted.length > 200 ? h('p', { class: 'ai-note' }, `And ${num(sorted.length - 200)} smaller files.`) : null);
    skipped.replaceChildren(skip.length ? h('details', { class: 'cp-skip' }, h('summary', null, `Left out: ${num(skip.length)} files`),
      h('ul', null, skip.slice(0, 500).map((s) => h('li', null, `${s.path}: ${s.reason}`)))) : '');
    announce(`Packed ${files.length} files, ${num(total)} tokens.`);
  }
  const later = debounce(run, 250);

  root.append(css('context-packer', CSS),
    zone, status,
    h('div', { class: 'split' },
      h('div', { class: 'stack' },
        h('div', { class: 'field' }, h('span', { class: 'label' }, 'Output format'), fmt),
        h('div', { class: 'stack', style: 'gap:0' }, gi, locks, tree),
        field('Skip files larger than', maxSel),
        field('Also ignore (gitignore patterns, one per line)', extra),
        field('Token budget', budget, 'You get a warning when the pack is bigger than this.'),
        picker.el),
      h('div', { class: 'stack' }, stats,
        h('div', { class: 'field' }, h('div', { class: 'dv-head' }, h('label', { for: 'cp-out' }, 'Packed text'), h('div', { class: 'dv-actions' }, copyBtn, dlBtn)), out),
        table, skipped)));
  if (ctx.initialFiles.length) fromFiles(ctx.initialFiles);
}
