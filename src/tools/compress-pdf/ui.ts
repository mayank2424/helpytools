import type { ToolContext } from '../../kit/types';
import { h, field, input, segmented, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { formatBytes, plural } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { mupdfGate, mupdfWasm, mupdfReady, MUPDF_NAME, MUPDF_MB } from '../merge-pdf/shared/mupdf';
import { PRESETS, parseTargetMB, outcome, type Preset } from './logic';
import type { Input, Output } from './worker';

type Mode = Preset | 'target';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: Mode = 'balanced';
  const gate = mupdfGate();
  root.append(gate.el);
  const hint = h('p', { class: 'muted', style: 'font-size:14px;margin:0' }, PRESETS.balanced.hint);
  const targetIn = input({ type: 'text', inputmode: 'decimal', value: '1', autocomplete: 'off', spellcheck: false });
  const targetField = field('Target size per file (MB)', targetIn, 'Tries lighter settings first and stops at the first one that fits.');
  targetField.hidden = true;
  const seg = segmented('Compression', [
    ...(Object.keys(PRESETS) as Preset[]).map((k) => ({ value: k, label: PRESETS[k].label })),
    { value: 'target', label: 'Target size' },
  ], mode, (v) => {
    mode = v as Mode;
    targetField.hidden = mode !== 'target';
    hint.textContent = mode === 'target' ? 'Pick the largest size you can accept. Text and drawings are never touched, only images.' : PRESETS[mode].hint;
  });
  const stats = h('div', { class: 'stat-row', hidden: true, 'aria-live': 'polite' });
  const notes = h('div', { class: 'stack', style: 'gap:6px' });

  const shell = pdfShell({
    root, ctx, multiple: true, dropLabel: 'Drop PDFs to compress', dropHint: 'One or many. Nothing is uploaded.', actionLabel: 'Compress PDF',
    async onFiles(_f, added) { stats.hidden = true; notes.replaceChildren(); for (const f of added) await closePdf(await openPdf(f, f.name)); },
    validate() {
      if (!mupdfReady()) return `Download ${MUPDF_NAME} first with the button above (about ${MUPDF_MB} MB, once).`;
      if (mode === 'target' && parseTargetMB(targetIn.value) === null) return 'Type a target size in MB, for example 1.5.';
      return null;
    },
    async run(files, job) {
      stats.hidden = true; notes.replaceChildren();
      const target = mode === 'target' ? parseTargetMB(targetIn.value)! : undefined;
      const level = mode === 'target' ? undefined : { quality: PRESETS[mode].quality, dpi: PRESETS[mode].dpi };
      const outs: File[] = [];
      const lines: { label: string; value: string }[] = [];
      const msgs: string[] = [];
      let before = 0, after = 0, missed = 0;
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const bytes = await f.arrayBuffer();
        const wasm = mupdfWasm();
        const r = await runJob<Output>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
          { wasm, file: { name: f.name, bytes }, level, target } satisfies Input,
          { signal: job.signal, transfer: [wasm, bytes], onProgress: (p, label) => job.progress((i + p) / files.length, label) });
        before += r.before;
        if (r.bytes) {
          const file = makeFile(r.bytes, renameExt(f.name, 'pdf', '-compressed'), 'application/pdf');
          outs.push(file);
          after += file.size;
          lines.push({ label: f.name.slice(0, 26), value: `${formatBytes(r.before)} to ${formatBytes(file.size)}` });
          msgs.push(outcome(f.name, r.before, file.size, formatBytes));
          if (target && !r.reachedTarget) { missed++; msgs.push(`${f.name} could not reach ${formatBytes(target)}. This is the smallest it got (quality ${r.level.quality}, ${r.level.dpi} dpi).`); }
        } else {
          after += r.before;
          lines.push({ label: f.name.slice(0, 26), value: 'already compact' });
          msgs.push(outcome(f.name, r.before, null, formatBytes));
        }
        if (r.images === 0) msgs.push(`${f.name} has no photos to recompress, so only its structure was tidied.`);
      }
      const saved = before - after;
      stats.replaceChildren(
        h('div', { class: 'stat' }, h('b', null, formatBytes(before)), h('span', null, 'Before')),
        h('div', { class: 'stat' }, h('b', null, formatBytes(after)), h('span', null, 'After')),
        h('div', { class: 'stat' }, h('b', null, saved > 0 ? `${Math.round((saved / before) * 100)}%` : '0%'), h('span', null, 'Saved')),
      );
      stats.hidden = false;
      notes.replaceChildren(...msgs.map((t) => h('p', { class: 'notice', style: 'margin:0' }, t)));
      if (outs.length) {
        ctx.emitResult({ files: outs, summary: `${plural(outs.length, 'file')} compressed, ${formatBytes(saved)} saved.` });
      }
      ctx.statement({
        title: 'Compression statement', lines: [...lines, { label: 'Setting', value: mode === 'target' ? `target ${formatBytes(target!)}` : PRESETS[mode].label.toLowerCase() }],
        total: { label: 'SAVED', value: formatBytes(Math.max(0, saved)) },
        note: `${missed ? `${plural(missed, 'file')} missed the target. ` : ''}${tookNote(job.elapsed())}`,
      });
      announce(outs.length ? `Compressed. ${formatBytes(Math.max(0, saved))} saved.` : 'Already compact. Nothing smaller to download.');
    },
  });
  shell.options.append(h('div', { class: 'panel stack' },
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Compression'), seg), hint, targetField));
  shell.stage.append(stats, notes);
}
