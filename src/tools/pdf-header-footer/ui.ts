import type { ToolContext } from '../../kit/types';
import { h, field, input, checkbox } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { MM } from '../merge-pdf/shared/geometry';
import { isoDate, SLOTS, type Slot } from './logic';

const LABELS: Record<Slot, string> = { 'top-left': 'Header left', 'top-center': 'Header centre', 'top-right': 'Header right', 'bottom-left': 'Footer left', 'bottom-center': 'Footer centre', 'bottom-right': 'Footer right' };
const DEFAULTS: Partial<Record<Slot, string>> = { 'top-left': '{file}', 'bottom-center': 'Page {page} of {total}', 'bottom-right': '{date}' };

/** PRESET keys: any slot in SLOTS ('top-left' to 'bottom-right'), each the starting text for that box (up to 200 characters, may be empty). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const start = (s: Slot) => { const p = ctx.preset[s]; return typeof p === 'string' && p.length <= 200 ? p : DEFAULTS[s] || ''; };
  const ins = Object.fromEntries(SLOTS.map((s) => [s, input({ value: start(s), autocomplete: 'off', spellcheck: false })])) as Record<Slot, HTMLInputElement>;
  const sizeIn = input({ type: 'number', min: '6', max: '36', step: '1', value: '9', inputmode: 'numeric' });
  const marginIn = input({ type: 'number', min: '3', max: '50', step: '1', value: '10', inputmode: 'numeric' });
  const startIn = input({ type: 'number', min: '0', step: '1', value: '1', inputmode: 'numeric' });
  const color = input({ type: 'color', value: '#333333', class: '' });
  const skip = checkbox('Skip the first page (cover)');
  let pages = 0;
  const shell = pdfShell({
    root, ctx, multiple: true, dropLabel: 'Drop PDFs', dropHint: 'One or many. Nothing is uploaded.', actionLabel: 'Add header and footer',
    async onFiles(_files, added) { for (const f of added) { const d = await openPdf(f, f.name); pages += d.numPages; void closePdf(d); } },
    validate() {
      if (!SLOTS.some((s) => ins[s].value.trim())) return 'Type some header or footer text first.';
      const s = Number(sizeIn.value), m = Number(marginIn.value);
      if (!(s >= 6 && s <= 36)) return 'Font size must be between 6 and 36.';
      if (!(m >= 3 && m <= 50)) return 'Margin must be between 3 and 50 mm.';
      return null;
    },
    async run(files, job) {
      const inputs = await Promise.all(files.map(async (f) => ({ name: f.name, bytes: await f.arrayBuffer() })));
      const texts = Object.fromEntries(SLOTS.map((s) => [s, ins[s].value]));
      const out = await runJob<ArrayBuffer[]>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), {
        files: inputs, texts, size: Number(sizeIn.value), margin: Number(marginIn.value) * MM, color: color.value, skipFirst: skip.input.checked, start: Number(startIn.value) || 1, date: isoDate(),
      }, { signal: job.signal, onProgress: job.progress, transfer: inputs.map((i) => i.bytes) });
      const results = out.map((b, i) => makeFile(b, renameExt(files[i].name, 'pdf', '-stamped'), 'application/pdf'));
      ctx.emitResult({ files: results, summary: `Added a header and footer to ${plural(files.length, 'file')}.` });
      ctx.statement({ title: 'Header and footer', lines: [...SLOTS.filter((s) => ins[s].value.trim()).slice(0, 5).map((s) => ({ label: LABELS[s], value: ins[s].value.slice(0, 24) })), { label: 'Size out', value: formatBytes(results.reduce((n, r) => n + r.size, 0)) }], total: { label: 'FILES', value: String(files.length) }, note: tookNote(job.elapsed()) });
      void pages;
    },
  });
  shell.options.append(h('div', { class: 'panel stack' },
    h('p', { class: 'muted', style: 'font-size:14px' }, 'Tokens: {page}, {total}, {date}, {file} and {title}. Leave a box empty to skip it.'),
    h('div', { class: 'grid-3' }, SLOTS.map((s) => field(LABELS[s], ins[s]))),
    h('div', { class: 'grid-3' }, field('Font size (pt)', sizeIn), field('Distance from edge (mm)', marginIn), field('First page number', startIn), field('Text colour', color)),
    skip));
}
