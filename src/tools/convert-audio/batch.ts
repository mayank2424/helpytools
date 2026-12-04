/**
 * The common shape of HelpyTools's batch audio tools: choose files, set options, run each file through the audio worker,
 * then publish the results, a player for the first result and a statement.
 */
import type { ToolContext, StatementLine } from '../../kit/types';
import { h, dropZone, fileList, button, progress, announce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { formatBytes, formatDuration, formatClock, plural } from '../../kit/format';
import { runAudio, isAbort, formatPicker, player, outName, UnreadableError } from './client';
import type { AudioJob, ProcessResult, EncodeResult } from './jobs';
import { FORMATS, AUDIO_ACCEPT, planOutput, type OutFormat } from './logic';

export interface BatchResult { file: File; out: File; res: EncodeResult & Partial<ProcessResult>; format: OutFormat }

export interface BatchConfig {
  ctx: ToolContext;
  root: HTMLElement;
  multiple?: boolean;
  dropLabel: string;
  action: string;
  /** Option controls shown between the file list and the run button. */
  controls?: HTMLElement[];
  formats?: (OutFormat | 'same')[];
  defaultFormat?: OutFormat | 'same';
  /** Build the worker job for one file. */
  job(file: File, format: OutFormat): AudioJob;
  suffix?: string;
  statementTitle: string;
  line?(r: BatchResult): StatementLine;
  extraLines?(results: BatchResult[]): StatementLine[];
  note?(results: BatchResult[]): string | undefined;
  onFilesChange?(files: File[]): void;
  /** Return a message to block the run (e.g. invalid options). */
  validate?(): string | null;
}

export function batchTool(cfg: BatchConfig) {
  const { ctx, root } = cfg;
  let files: File[] = [...ctx.initialFiles];
  let ctrl: AbortController | null = null;
  const listSlot = h('div');
  const playSlot = h('div', { class: 'stack', style: 'gap:8px' });
  const prog = progress();
  const picker = cfg.formats ? formatPicker({ formats: cfg.formats, value: cfg.defaultFormat || cfg.formats[0] }) : null;
  const go = button(cfg.action, () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const drop = dropZone({
    accept: AUDIO_ACCEPT, multiple: cfg.multiple !== false, label: cfg.dropLabel,
    hint: 'MP3, WAV, M4A, OGG, Opus or FLAC. Nothing is uploaded.',
    onFiles: (f) => { files = cfg.multiple === false ? f.slice(0, 1) : [...files, ...f]; ctx.error(null); paint(); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not an audio file. This tool opens MP3, WAV, M4A, OGG, Opus and FLAC.`),
  });
  const paint = () => {
    listSlot.replaceChildren(files.length ? fileList(files, (i) => { files.splice(i, 1); paint(); }) : '');
    go.disabled = !files.length;
    cfg.onFilesChange?.(files);
  };
  async function run() {
    const msg = cfg.validate?.();
    if (msg) { ctx.error(msg); return; }
    ctx.reset(); ctx.error(null); playSlot.replaceChildren();
    ctrl = new AbortController(); cancel.hidden = false; go.disabled = true;
    const t0 = performance.now();
    const results: BatchResult[] = [];
    const failures: string[] = [];
    try {
      const avail = picker ? (await picker.ready).ok : undefined;
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const format = planOutput(f.name, picker ? picker.value : 'same', avail || {});
        const label = files.length > 1 ? `${f.name} (${i + 1} of ${files.length})` : f.name;
        try {
          const res = await runAudio<EncodeResult & Partial<ProcessResult>>(cfg.job(f, format), {
            signal: ctrl.signal, onProgress: (p, l) => prog.set((i + p) / files.length, `${l || 'Working'}: ${label}`),
          });
          const fi = FORMATS[format];
          const out = makeFile(res.bytes as BlobPart, outName(f.name, fi.ext, cfg.suffix || ''), fi.mime);
          results.push({ file: f, out, res, format });
        } catch (e) {
          if (isAbort(e)) throw e;
          failures.push(e instanceof Error ? e.message : String(e));
        }
      }
      if (failures.length) ctx.error(failures.join(' '));
      if (!results.length) return;
      ctx.emitResult({ files: results.map((r) => r.out), summary: `${cfg.action.replace(/^\w/, (c) => c.toUpperCase())}: ${plural(results.length, 'file')} ready.` });
      playSlot.append(h('p', { class: 'label' }, results.length > 1 ? `Listen to ${results[0].out.name}` : 'Listen to the result'), player(results[0].out, `Result: ${results[0].out.name}`));
      const totalIn = results.reduce((n, r) => n + r.file.size, 0);
      const totalOut = results.reduce((n, r) => n + r.out.size, 0);
      ctx.statement({
        title: cfg.statementTitle,
        lines: [
          ...results.slice(0, 8).map((r) => cfg.line ? cfg.line(r) : { label: r.out.name, value: `${formatClock(r.res.duration, true)} · ${formatBytes(r.out.size)}` }),
          ...(results.length > 8 ? [{ label: `and ${results.length - 8} more`, value: '' }] : []),
          ...(cfg.extraLines ? cfg.extraLines(results) : []),
          { label: 'Size', value: `${formatBytes(totalIn)} to ${formatBytes(totalOut)}` },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'FILES', value: String(results.length) },
        note: [cfg.note?.(results), `Took ${formatDuration(performance.now() - t0)} on this device.`].filter(Boolean).join(' '),
      });
      announce(`${plural(results.length, 'file')} ready.`);
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof UnreadableError || e instanceof Error ? e.message : String(e));
    } finally {
      prog.hide(); cancel.hidden = true; go.disabled = !files.length; ctrl = null;
    }
  }
  const options = [...(cfg.controls || []), picker?.el].filter(Boolean) as HTMLElement[];
  root.append(drop, listSlot, options.length ? h('div', { class: 'panel stack' }, options) : '', h('div', { class: 'row' }, go, cancel), prog.el, playSlot);
  paint();
  return { get files() { return files; }, picker, run };
}
