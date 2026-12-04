import type { ToolContext } from '../../kit/types';
import { h, dropZone, button, progress, field, input, select, segmented, announce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { formatBytes, formatDuration } from '../../kit/format';
import { runAudio, isAbort, formatPicker, player, outName } from '../convert-audio/client';
import { AUDIO_ACCEPT, FORMATS, planOutput, formatTime } from '../convert-audio/logic';
import { FADE_CURVES, type FadeCurve } from '../convert-audio/dsp';
import type { ProcessResult, Op } from '../convert-audio/jobs';
import { selectionEditor } from './editor';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: 'keep' | 'remove' = 'keep';
  let ctrl: AbortController | null = null;
  const prog = progress();
  const editor = selectionEditor({
    initial: (d) => ({ start: d * 0.1, end: d * 0.9 }),
    onError: (m) => ctx.error(m),
  });
  const fadeIn = input({ type: 'number', min: '0', max: '60', step: '0.1', value: '0', inputmode: 'decimal' });
  const fadeOut = input({ type: 'number', min: '0', max: '60', step: '0.1', value: '0', inputmode: 'decimal' });
  const curve = select(FADE_CURVES.map((c) => ({ value: c.value, label: c.label })), 'exponential');
  const picker = formatPicker({ formats: ['same', 'mp3', 'm4a', 'ogg', 'wav', 'flac'], value: 'same' });
  const go = button('Trim', () => run(), '');
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const playSlot = h('div', { class: 'stack', style: 'gap:8px' });
  const opts = h('div', { class: 'panel stack', hidden: true },
    h('div', { class: 'field' }, h('p', { class: 'label' }, 'Selection'),
      segmented('Selection', [{ value: 'keep', label: 'Keep selection' }, { value: 'remove', label: 'Remove selection' }], mode, (v) => { mode = v as 'keep' | 'remove'; })),
    h('div', { class: 'grid-3' }, field('Fade in (seconds)', fadeIn), field('Fade out (seconds)', fadeOut), field('Fade curve', curve)),
    picker.el,
    h('div', { class: 'row' }, go, cancel), prog.el);
  const drop = dropZone({
    accept: AUDIO_ACCEPT, multiple: false, label: 'Drop an audio file to trim', hint: 'MP3, WAV, M4A, OGG, Opus or FLAC. Nothing is uploaded.',
    onFiles: async ([f]) => { ctx.reset(); playSlot.replaceChildren(); opts.hidden = true; await editor.load(f); opts.hidden = !editor.file; },
    onReject: (bad) => ctx.error(`${bad[0].name} is not an audio file. Trim audio opens MP3, WAV, M4A, OGG, Opus and FLAC.`),
  });

  async function run() {
    const f = editor.file; const s = editor.selection;
    if (!f || !s) return;
    const fi = Number(fadeIn.value) || 0; const fo = Number(fadeOut.value) || 0;
    if (fi < 0 || fo < 0) { ctx.error('Fades cannot be negative.'); return; }
    editor.stop(); ctx.reset(); ctx.error(null); playSlot.replaceChildren();
    ctrl = new AbortController(); go.disabled = true; cancel.hidden = false;
    const t0 = performance.now();
    try {
      const avail = (await picker.ready).ok;
      const format = planOutput(f.name, picker.value, avail);
      const keep = mode === 'keep';
      const ops: Op[] = keep ? [] : [{ op: 'cut', start: s.start, end: s.end }];
      if (fi || fo) ops.push({ op: 'fade', in: fi, out: fo, curve: curve.value as FadeCurve });
      const res = await runAudio<ProcessResult>({ kind: 'process', sources: [keep ? { file: f, start: s.start, end: s.end } : { file: f }], ops, output: { format } },
        { signal: ctrl.signal, onProgress: (p, l) => prog.set(p, l || 'Working') });
      const fmt = FORMATS[format];
      const out = makeFile(res.bytes as BlobPart, outName(f.name, fmt.ext, '-trimmed'), fmt.mime);
      ctx.emitResult({ files: [out], summary: `Trimmed to ${formatTime(res.duration)}.` });
      playSlot.append(h('p', { class: 'label' }, 'Listen to the result'), player(out, `Result: ${out.name}`));
      ctx.statement({
        title: 'Trim statement',
        lines: [
          { label: 'Original', value: formatTime(editor.duration) },
          { label: keep ? 'Kept' : 'Removed', value: `${formatTime(s.start)} to ${formatTime(s.end)}` },
          ...(fi || fo ? [{ label: 'Fades', value: `${fi} s in, ${fo} s out` }] : []),
          { label: 'Format', value: fmt.label },
          { label: 'Size', value: `${formatBytes(f.size)} to ${formatBytes(out.size)}` },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'NEW LENGTH', value: formatTime(res.duration) },
        note: `Took ${formatDuration(performance.now() - t0)} on this device.`,
      });
      announce(`Trimmed. New length ${formatTime(res.duration)}.`);
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); go.disabled = false; cancel.hidden = true; ctrl = null; }
  }

  root.append(drop, editor.el, opts, playSlot);
  if (ctx.initialFiles[0]) void editor.load(ctx.initialFiles[0]).then(() => { opts.hidden = !editor.file; });
}
