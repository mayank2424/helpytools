import type { ToolContext } from '../../kit/types';
import { h, field, input, button, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { toLocalInput, fromLocalInput } from './logic';

interface Read { title: string; author: string; subject: string; keywords: string; creator: string; producer: string; created: number | null; modified: number | null; hasXmp: boolean; pages: number }
const KEYS = ['title', 'author', 'subject', 'keywords', 'creator', 'producer'] as const;
const LABEL: Record<string, string> = { title: 'Title', author: 'Author', subject: 'Subject', keywords: 'Keywords (comma separated)', creator: 'Created with (app)', producer: 'Producer (PDF library)' };
const worker = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

export function mount(root: HTMLElement, ctx: ToolContext) {
  const ins = Object.fromEntries(KEYS.map((k) => [k, input({ autocomplete: 'off', spellcheck: false })])) as Record<typeof KEYS[number], HTMLInputElement>;
  const created = input({ type: 'datetime-local' });
  const modified = input({ type: 'datetime-local' });
  const note = h('p', { class: 'muted', style: 'font-size:14px' });
  let read: Read | null = null;
  let mode: 'write' | 'strip' = 'write';
  const strip = button('Remove all metadata', () => { mode = 'strip'; void shell.runNow().finally(() => { mode = 'write'; }); }, 'ghost');

  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a PDF', actionLabel: 'Save changes',
    async onFiles(files) {
      read = null;
      if (!files[0]) return;
      const bytes = await files[0].arrayBuffer();
      read = await runJob<Read>(worker, { op: 'read', bytes, name: files[0].name }, { transfer: [bytes] });
      for (const k of KEYS) ins[k].value = read[k];
      created.value = toLocalInput(read.created ? new Date(read.created) : null);
      modified.value = toLocalInput(read.modified ? new Date(read.modified) : null);
      note.textContent = `${read.pages} pages.${read.hasXmp ? ' This PDF also has XMP metadata, which is removed when you save so readers show your values.' : ''}`;
      announce(read.title ? `Title: ${read.title}` : 'This PDF has no title.');
    },
    async run(files, job) {
      const f = files[0];
      const bytes = await f.arrayBuffer();
      const values = { ...Object.fromEntries(KEYS.map((k) => [k, ins[k].value])), created: fromLocalInput(created.value)?.getTime() ?? null, modified: fromLocalInput(modified.value)?.getTime() ?? null };
      const out = await runJob<ArrayBuffer>(worker, mode === 'strip' ? { op: 'strip', bytes, name: f.name } : { op: 'write', bytes, name: f.name, values },
        { signal: job.signal, onProgress: job.progress, transfer: [bytes] });
      const file = makeFile(out, renameExt(f.name, 'pdf', mode === 'strip' ? '-clean' : ''), 'application/pdf');
      if (mode === 'strip') { for (const k of KEYS) ins[k].value = ''; created.value = ''; modified.value = ''; }
      ctx.emitResult({ files: [file], summary: mode === 'strip' ? 'Removed the document information and XMP metadata.' : 'Saved the new document properties.' });
      ctx.statement({ title: mode === 'strip' ? 'Metadata removed' : 'Metadata updated', lines: mode === 'strip'
        ? [{ label: 'File', value: f.name }, { label: 'Fields cleared', value: String(KEYS.filter((k) => read?.[k]).length + (read?.created ? 1 : 0) + (read?.modified ? 1 : 0)) }, { label: 'XMP stream', value: read?.hasXmp ? 'removed' : 'none' }]
        : [{ label: 'File', value: f.name }, ...KEYS.filter((k) => ins[k].value).slice(0, 4).map((k) => ({ label: LABEL[k].split(' (')[0], value: ins[k].value.slice(0, 24) }))],
      total: { label: 'SIZE', value: formatBytes(file.size) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.options.append(h('div', { class: 'panel stack' }, note,
    h('div', { class: 'pdfx-fields' }, KEYS.map((k) => field(LABEL[k], ins[k])), field('Created', created), field('Modified', modified))));
  shell.actions.append(strip);
  const sync = () => { strip.disabled = !shell.files().length; };
  shell.go.addEventListener('click', sync);
  new MutationObserver(sync).observe(shell.go, { attributes: true, attributeFilter: ['disabled'] });
  sync();
}
