import type { ToolContext } from '../../kit/types';
import { h, input, field, segmented, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, baseName } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { partName, formatRanges } from '../merge-pdf/shared/ranges';
import { splitGroups, parseSize, type SplitMode } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let total = 0;
  let mode: SplitMode = 'each';
  const nIn = input({ type: 'number', min: '1', step: '1', value: '2', inputmode: 'numeric' });
  const rangeIn = input({ placeholder: 'For example 1-3,5,8-', autocomplete: 'off', spellcheck: false });
  const sizeIn = input({ value: '1', inputmode: 'decimal' });
  const nField = field('Pages per part', nIn);
  const rangeField = field('Ranges (one file per part)', rangeIn, 'Commas separate files: 1-3,5,8- makes three PDFs.');
  const sizeField = field('Largest part, in MB', sizeIn, 'You can also type a size in KB, for example 500 KB.');
  const info = h('p', { class: 'mono muted', style: 'font-size:14px', 'aria-live': 'polite' });
  const seg = segmented('Split mode', [
    { value: 'each', label: 'Every page' }, { value: 'every', label: 'Every N pages' }, { value: 'ranges', label: 'Ranges' }, { value: 'size', label: 'By size' },
  ], mode, (v) => { mode = v as SplitMode; paint(); });
  const segField = h('div', { class: 'field' }, h('span', { class: 'label' }, 'Split'), seg);

  function plan(): { groups: number[][]; error?: string } {
    return splitGroups(mode, total, { n: Number(nIn.value), ranges: rangeIn.value });
  }
  function paint() {
    nField.hidden = mode !== 'every'; rangeField.hidden = mode !== 'ranges'; sizeField.hidden = mode !== 'size';
    if (!total) { info.textContent = ''; return; }
    if (mode === 'size') {
      const b = parseSize(sizeIn.value);
      info.textContent = b ? `Parts of up to ${formatBytes(b)} each, from ${plural(total, 'page')}.` : 'Enter a size, for example 1 or 500 KB.';
      return;
    }
    const p = plan();
    info.textContent = p.error || `${plural(p.groups.length, 'file')}: ${p.groups.slice(0, 6).map((g) => formatRanges(g)).join(' · ')}${p.groups.length > 6 ? ' ...' : ''}`;
  }
  [nIn, rangeIn, sizeIn].forEach((i) => i.addEventListener('input', paint));

  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a PDF to split', actionLabel: 'Split PDF',
    async onFiles(files) {
      total = 0;
      if (files[0]) { const d = await openPdf(files[0], files[0].name); total = d.numPages; void closePdf(d); announce(`${plural(total, 'page')}.`); }
      paint();
    },
    validate() {
      if (mode === 'size') return parseSize(sizeIn.value) ? null : 'Enter a size for each part, for example 1 (MB) or 500 KB.';
      const p = plan();
      if (p.error) return p.error;
      if (p.groups.length < 1) return 'Nothing to split.';
      return null;
    },
    async run(files, job) {
      const f = files[0];
      const bytes = await f.arrayBuffer();
      const maxBytes = mode === 'size' ? parseSize(sizeIn.value)! : undefined;
      const res = await runJob<{ parts: { pages: number[]; bytes: ArrayBuffer }[] }>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { bytes, name: f.name, groups: maxBytes ? undefined : plan().groups, maxBytes }, { signal: job.signal, onProgress: job.progress, transfer: [bytes] });
      const base = baseName(f.name);
      const out = res.parts.map((p) => makeFile(p.bytes, partName(base, p.pages), 'application/pdf'));
      const over = maxBytes ? out.filter((x) => x.size > maxBytes).length : 0;
      ctx.emitResult({ files: out, summary: `Split into ${plural(out.length, 'file')}.${over ? ` ${plural(over, 'part')} still go over the limit because a single page is larger than it.` : ''}` });
      ctx.statement({ title: 'Split statement', lines: [{ label: 'File', value: f.name }, { label: 'Pages', value: String(total) }, { label: 'Mode', value: mode === 'each' ? 'every page' : mode === 'every' ? `every ${nIn.value} pages` : mode === 'ranges' ? rangeIn.value : `max ${formatBytes(maxBytes!)}` }, { label: 'Size in', value: formatBytes(f.size) }], total: { label: 'FILES', value: String(out.length) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.options.append(h('div', { class: 'panel stack' }, segField, nField, rangeField, sizeField, info));
  paint();
}
