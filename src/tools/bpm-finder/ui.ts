import type { ToolContext } from '../../kit/types';
import { h, dropZone, button, progress, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { runAudio, isAbort } from '../convert-audio/client';
import { AUDIO_ACCEPT, formatTime } from '../convert-audio/logic';
import type { Pcm } from '../convert-audio/dsp';
import { tapTempo } from '../metronome/logic';
import type { BpmResult } from './logic';

const MAX_SECONDS = 240;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let ctrl: AbortController | null = null;
  const taps: number[] = [];
  const prog = progress();
  const result = h('div', { class: 'panel stack', hidden: true });
  const tapOut = h('p', { class: 'big-num', 'aria-live': 'polite' }, '·');
  const tapBtn = button('Tap', () => tap(), '', { style: 'min-width:160px;min-height:64px;font-size:18px' });
  const tapHint = h('p', { class: 'muted', style: 'font-size:14px' }, 'Tap in time with the beat (or press the space bar while the button has focus). Pause for two seconds to start again.');
  function tap() {
    taps.push(performance.now()); if (taps.length > 16) taps.shift();
    const b = tapTempo(taps);
    tapOut.textContent = b ? `${b} BPM` : 'Keep tapping';
  }
  const drop = dropZone({
    accept: AUDIO_ACCEPT, multiple: false, label: 'Drop a song to find its BPM', hint: 'MP3, WAV, M4A, OGG, Opus or FLAC. Nothing is uploaded.',
    onFiles: ([f]) => run(f),
    onReject: (bad) => ctx.error(`${bad[0].name} is not an audio file. BPM finder opens MP3, WAV, M4A, OGG, Opus and FLAC.`),
  });
  async function run(f: File) {
    ctrl?.abort(); ctx.reset(); ctx.error(null); result.hidden = true;
    ctrl = new AbortController();
    const t0 = performance.now();
    try {
      const pcm = await runAudio<Pcm>({ kind: 'decode', source: { file: f, start: 0, end: MAX_SECONDS } }, { signal: ctrl.signal, onProgress: (p, l) => prog.set(p * 0.7, l || 'Decoding') });
      const n = pcm.channels[0]?.length || 0;
      const mono = new Float32Array(n);
      for (const c of pcm.channels) for (let i = 0; i < n; i++) mono[i] += c[i] / pcm.channels.length;
      prog.set(0.75, 'Finding the beat');
      const r = await runJob<BpmResult | null>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), { mono, sampleRate: pcm.sampleRate }, { signal: ctrl.signal, transfer: [mono.buffer] });
      const dur = n / pcm.sampleRate;
      if (!r) { ctx.error(dur < 5 ? `${f.name} is too short. Tempo needs at least 5 seconds of music.` : `No steady beat was found in ${f.name}. Try tapping along instead.`); return; }
      const rounded = Math.round(r.bpm);
      result.replaceChildren(
        h('p', { class: 'label' }, f.name),
        h('div', { class: 'stat-row' },
          h('div', { class: 'stat' }, h('b', { 'data-bpm': String(r.bpm) }, `${rounded} BPM`), h('span', null, `Tempo (${r.bpm.toFixed(1)})`)),
          h('div', { class: 'stat' }, h('b', null, r.alternatives.map((a) => Math.round(a)).join(' or ') || 'none'), h('span', null, 'Half or double')),
          h('div', { class: 'stat' }, h('b', null, r.confidence > 0.5 ? 'High' : r.confidence > 0.25 ? 'Medium' : 'Low'), h('span', null, 'Confidence'))),
        h('p', { class: 'muted', style: 'font-size:13px' }, `Analysed ${formatTime(dur)}${dur >= MAX_SECONDS - 0.5 ? ` (the first ${MAX_SECONDS / 60} minutes)` : ''}. Tap along below to check it.`));
      result.hidden = false;
      ctx.statement({
        title: 'Tempo statement',
        lines: [{ label: 'File', value: f.name }, { label: 'Analysed', value: formatTime(dur) }, { label: 'Half or double', value: r.alternatives.map((a) => String(Math.round(a))).join(' / ') }, { label: 'Uploaded', value: '0 bytes' }],
        total: { label: 'BPM', value: String(rounded) },
        note: `Took ${Math.round(performance.now() - t0)} ms on this device.`,
      });
      announce(`${rounded} BPM.`);
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
    } finally { prog.hide(); }
  }
  root.append(drop, prog.el, result,
    h('div', { class: 'panel stack', style: 'align-items:center;text-align:center' }, h('h2', { style: 'font-size:18px' }, 'Tap tempo'), tapOut, tapBtn, tapHint));
  if (ctx.initialFiles[0]) void run(ctx.initialFiles[0]);
}
