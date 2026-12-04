/** Loads an audio file into a waveform with a selection, precise time inputs and selection playback. */
import { h, field, input, button, progress, announce } from '../../kit/dom';
import { getPeaks, isAbort } from '../convert-audio/client';
import { formatTime, parseTime } from '../convert-audio/logic';
import type { Peaks } from '../convert-audio/peaks';
import { waveformView, type Selection } from './waveform-view';

export interface EditorOptions {
  maxLength?: number;
  initial(duration: number): Selection;
  onError(msg: string | null): void;
  onChange?(sel: Selection): void;
}

export function selectionEditor(opts: EditorOptions) {
  let wave: ReturnType<typeof waveformView> | null = null;
  let peaks: Peaks | null = null;
  let file: File | null = null;
  let ctrl: AbortController | null = null;
  const audio = h('audio', { preload: 'auto' });
  let audioUrl = '';
  const prog = progress();
  const waveSlot = h('div');
  const startIn = input({ inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false' });
  const endIn = input({ inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false' });
  const lenOut = h('b', null, '0:00.000');
  const play = button('Play selection', () => togglePlay(), 'ghost');
  const playNote = h('p', { class: 'muted', style: 'font-size:13px', role: 'status' });
  const controls = h('div', { class: 'stack', hidden: true },
    waveSlot,
    h('div', { class: 'grid-3' },
      field('Start (m:ss.ms)', startIn, 'Type a time, or drag the handles. Arrow keys move a focused handle by 0.1 s, Shift by 1 s.'),
      field('End (m:ss.ms)', endIn),
      h('div', { class: 'stat' }, lenOut, h('span', null, 'Selection length'))),
    h('div', { class: 'row' }, play), playNote);
  const el = h('div', { class: 'stack' }, prog.el, controls);

  const sync = (s: Selection) => {
    if (document.activeElement !== startIn) startIn.value = formatTime(s.start);
    if (document.activeElement !== endIn) endIn.value = formatTime(s.end);
    lenOut.textContent = formatTime(s.end - s.start);
    opts.onChange?.(s);
  };
  const commit = () => {
    if (!wave || !peaks) return;
    const a = parseTime(startIn.value); const b = parseTime(endIn.value);
    if (a === null || b === null) { opts.onError('Times look like 1:05.250 or 65.25 (minutes, seconds and milliseconds).'); return; }
    if (b <= a) { opts.onError('The end time must be after the start time.'); return; }
    opts.onError(null);
    wave.setSelection({ start: a, end: b });
    const s = wave.selection;
    startIn.value = formatTime(s.start); endIn.value = formatTime(s.end);
    sync(s);
    if (opts.maxLength && b - a > opts.maxLength + 1e-6) announce(`Selection limited to ${opts.maxLength} seconds.`);
  };
  for (const i of [startIn, endIn]) { i.addEventListener('change', commit); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') commit(); }); }

  let raf = 0;
  const stop = () => { audio.pause(); cancelAnimationFrame(raf); play.textContent = 'Play selection'; wave?.setPlayhead(null); };
  const tick = () => {
    if (!wave) return;
    const s = wave.selection;
    if (audio.currentTime >= s.end || audio.paused) { stop(); return; }
    wave.setPlayhead(audio.currentTime);
    raf = requestAnimationFrame(tick);
  };
  async function togglePlay(from?: number) {
    if (!wave) return;
    if (!audio.paused && from === undefined) { stop(); return; }
    const s = wave.selection;
    try {
      audio.currentTime = from ?? s.start;
      await audio.play();
      play.textContent = 'Stop';
      playNote.textContent = '';
      raf = requestAnimationFrame(tick);
    } catch {
      playNote.textContent = 'This browser cannot play this format directly, so there is no preview. Saving still works.';
    }
  }

  async function load(f: File) {
    ctrl?.abort(); stop();
    file = f; opts.onError(null);
    controls.hidden = true; wave?.destroy(); wave = null; peaks = null;
    ctrl = new AbortController();
    prog.busy('Reading the waveform');
    try {
      peaks = await getPeaks(f, { signal: ctrl.signal, onProgress: (p, l) => prog.set(p, l || 'Reading the waveform') });
      if (!peaks.duration) throw new Error(`${f.name} has no audio in it.`);
      const initial = opts.initial(peaks.duration);
      wave = waveformView({ peaks, selection: initial, maxLength: opts.maxLength, label: f.name, onChange: sync, onSeek: (t) => { if (!audio.paused) togglePlay(t); } });
      waveSlot.replaceChildren(wave.el);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      audioUrl = URL.createObjectURL(f); audio.src = audioUrl;
      controls.hidden = false;
      sync(wave.selection);
      announce(`${f.name} loaded, ${formatTime(peaks.duration)} long.`);
    } catch (e) {
      if (!isAbort(e)) opts.onError(e instanceof Error ? e.message : String(e));
      file = null;
    } finally { prog.hide(); }
  }

  window.addEventListener('pagehide', stop);
  return {
    el, load, stop,
    get file() { return file; },
    get duration() { return peaks?.duration || 0; },
    get selection(): Selection | null { return wave ? wave.selection : null; },
  };
}
