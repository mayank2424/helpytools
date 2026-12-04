import type { ToolContext } from '../../kit/types';
import { h, dropZone, button, progress, field, input, segmented, announce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { formatBytes, formatDuration } from '../../kit/format';
import { runAudio, isAbort, detectOutputs, player, outName } from '../convert-audio/client';
import { AUDIO_ACCEPT, FORMATS, formatTime } from '../convert-audio/logic';
import type { ProcessResult } from '../convert-audio/jobs';
import { selectionEditor } from '../trim-audio/editor';
import { MAX_RINGTONE_SECONDS, clampClip } from './logic';

const MAX_RINGTONE = MAX_RINGTONE_SECONDS;

/** PRESET keys: `phone` (m4r for iPhone or mp3 for Android; m4r falls back to mp3 where the browser has no AAC encoder). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let target: 'm4r' | 'mp3' = ctx.preset.phone === 'mp3' ? 'mp3' : 'm4r';
  let ctrl: AbortController | null = null;
  const prog = progress();
  const editor = selectionEditor({ maxLength: MAX_RINGTONE, initial: (d) => ({ start: 0, end: Math.min(d, 30) }), onError: (m) => ctx.error(m) });
  const fin = input({ type: 'number', min: '0', max: '10', step: '0.1', value: '0.5', inputmode: 'decimal' });
  const fout = input({ type: 'number', min: '0', max: '10', step: '0.1', value: '1.5', inputmode: 'decimal' });
  const aacNote = h('p', { class: 'notice', hidden: true });
  const segWrap = h('div', { class: 'field' }, h('p', { class: 'label' }, 'Phone'));
  const go = button('Make ringtone', () => run(), '');
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const howto = h('div', { class: 'panel stack', hidden: true });
  const playSlot = h('div', { class: 'stack', style: 'gap:8px' });
  const opts = h('div', { class: 'panel stack', hidden: true },
    h('p', { class: 'muted', style: 'font-size:13px' }, `Pick up to ${MAX_RINGTONE} seconds. The handles stop at ${MAX_RINGTONE} seconds.`),
    segWrap, aacNote,
    h('div', { class: 'grid-2' }, field('Fade in (seconds)', fin), field('Fade out (seconds)', fout)),
    h('div', { class: 'row' }, go, cancel), prog.el);
  detectOutputs().then((a) => {
    const choices = [{ value: 'm4r', label: 'iPhone (.m4r)' }, { value: 'mp3', label: 'Android (.mp3)' }].filter((c) => c.value !== 'm4r' || a.ok.m4r);
    if (!a.ok.m4r) {
      target = 'mp3';
      aacNote.hidden = false;
      aacNote.textContent = 'iPhone ringtones (.m4r) need an AAC encoder, and this browser does not have one (Firefox, and Chrome on Linux, ship without it). You can still save an MP3 for Android, or open this page in Safari, or in Chrome or Edge on a Mac or Windows PC, to make an .m4r.';
    }
    segWrap.append(segmented('Phone', choices, target, (v) => { target = v as 'm4r' | 'mp3'; }));
  });
  const drop = dropZone({
    accept: AUDIO_ACCEPT, multiple: false, label: 'Drop a song to make a ringtone', hint: 'MP3, WAV, M4A, OGG, Opus or FLAC. Nothing is uploaded.',
    onFiles: async ([f]) => { ctx.reset(); playSlot.replaceChildren(); howto.hidden = true; opts.hidden = true; await editor.load(f); opts.hidden = !editor.file; },
    onReject: (bad) => ctx.error(`${bad[0].name} is not an audio file. Ringtone maker opens MP3, WAV, M4A, OGG, Opus and FLAC.`),
  });

  async function run() {
    const f = editor.file; const s = editor.selection;
    if (!f || !s) return;
    const fi = Math.max(0, Number(fin.value) || 0); const fo = Math.max(0, Number(fout.value) || 0);
    editor.stop(); ctx.reset(); ctx.error(null); playSlot.replaceChildren(); howto.hidden = true;
    ctrl = new AbortController(); go.disabled = true; cancel.hidden = false;
    const t0 = performance.now();
    try {
      const { end } = clampClip(s.start, s.end, editor.duration);
      const res = await runAudio<ProcessResult>({
        kind: 'process', sources: [{ file: f, start: s.start, end }], output: { format: target, bitrate: 192000 },
        ops: fi || fo ? [{ op: 'fade', in: fi, out: fo, curve: 'exponential' }] : [],
      }, { signal: ctrl.signal, onProgress: (p, l) => prog.set(p, l || 'Working') });
      const fmt = FORMATS[target];
      const out = makeFile(res.bytes as BlobPart, outName(f.name, fmt.ext, '-ringtone'), fmt.mime);
      ctx.emitResult({ files: [out], summary: `Ringtone ready: ${formatTime(res.duration)}.` });
      playSlot.append(h('p', { class: 'label' }, 'Listen to the ringtone'), player(out, `Ringtone: ${out.name}`));
      howto.replaceChildren(...(target === 'm4r' ? [
        h('h2', { style: 'font-size:18px' }, 'Put it on your iPhone'),
        h('ol', { class: 'stack', style: 'gap:6px;padding-left:20px;margin:0' },
          h('li', null, 'Download the .m4r file.'),
          h('li', null, 'Connect the iPhone to your Mac with a cable and open Finder. Select the iPhone in the sidebar (unlock it and tap Trust if asked).'),
          h('li', null, 'Drag the .m4r file onto the iPhone window in Finder.'),
          h('li', null, 'On the iPhone: Settings, Sounds and Haptics, Ringtone. Your ringtone is at the top of the list.')),
      ] : [
        h('h2', { style: 'font-size:18px' }, 'Put it on your Android phone'),
        h('ol', { class: 'stack', style: 'gap:6px;padding-left:20px;margin:0' },
          h('li', null, 'Copy the MP3 to the phone, for example into the Ringtones folder over USB, or download it on the phone.'),
          h('li', null, 'Open Settings, Sound, Phone ringtone, and pick it. On some phones you add it with a plus button or from the Files app; the menu names vary by maker.')),
      ]));
      howto.hidden = false;
      ctx.statement({
        title: 'Ringtone statement',
        lines: [
          { label: 'From', value: f.name },
          { label: 'Clip', value: `${formatTime(s.start)} to ${formatTime(end)}` },
          { label: 'Fades', value: `${fi} s in, ${fo} s out` },
          { label: 'Format', value: target === 'm4r' ? 'M4R (AAC), iPhone' : 'MP3, Android' },
          { label: 'Size', value: formatBytes(out.size) },
          { label: 'Uploaded', value: '0 bytes' },
        ],
        total: { label: 'LENGTH', value: formatTime(res.duration) },
        note: `Took ${formatDuration(performance.now() - t0)} on this device.`,
      });
      announce('Ringtone ready.');
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); go.disabled = false; cancel.hidden = true; ctrl = null; }
  }
  root.append(drop, editor.el, opts, playSlot, howto);
  if (ctx.initialFiles[0]) void editor.load(ctx.initialFiles[0]).then(() => { opts.hidden = !editor.file; });
}
