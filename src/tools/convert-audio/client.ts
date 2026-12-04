/**
 * Page-side helpers shared by the audio tools: run jobs on the audio worker (with a Web Audio fallback for files
 * the worker cannot decode), detect which encoders this browser has, and small UI pieces.
 */
import { runJob, isAbort } from '../../kit/job';
import { h, field, select } from '../../kit/dom';
import { baseName } from '../../kit/files';
import type { AudioJob, AudioSource, Measure } from './jobs';
import type { Pcm } from './dsp';
import { computePeaks, type Peaks } from './peaks';
import { FORMATS, type OutFormat } from './logic';

export { isAbort };

const makeWorker = () => new Worker(new URL('./audio.worker.ts', import.meta.url), { type: 'module' });

/** Decode with Web Audio on the page. Used when WebCodecs in a worker cannot decode the file. */
export async function decodeOnPage(file: File, sampleRate: number): Promise<Pcm> {
  const Ctx = (window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext);
  const ctx = new Ctx(1, 1, sampleRate > 2999 && sampleRate < 384001 ? sampleRate : 48000);
  const buf = await file.arrayBuffer();
  let ab: AudioBuffer;
  try {
    ab = await new Promise<AudioBuffer>((res, rej) => { const p = ctx.decodeAudioData(buf, res, rej); if (p && typeof p.catch === 'function') p.catch(rej); });
  } catch {
    throw new UnreadableError(file.name);
  }
  return { sampleRate: ab.sampleRate, channels: Array.from({ length: ab.numberOfChannels }, (_, c) => ab.getChannelData(c).slice()) };
}

export class UnreadableError extends Error {
  constructor(name: string) {
    super(`${name} could not be read. It may be damaged, or it is not an audio file this browser can open (MP3, WAV, M4A, AAC, OGG, Opus or FLAC).`);
    this.name = 'UnreadableError';
  }
}

const sourcesOf = (job: AudioJob): AudioSource[] => ('sources' in job ? job.sources : [job.source]);

const transferOf = (job: AudioJob): Transferable[] => {
  const t: Transferable[] = [];
  for (const s of sourcesOf(job)) if (s.pcm) for (const c of s.pcm.channels) t.push(c.buffer);
  return t;
};

/**
 * Run a job on the audio worker. When the worker cannot decode a source, decode it on the page and retry,
 * so every format the browser can play still works.
 */
export async function runAudio<T>(job: AudioJob, opts: { onProgress?: (p: number, label?: string) => void; signal?: AbortSignal } = {}): Promise<T> {
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      return await runJob<T>(makeWorker, job, { ...opts, transfer: transferOf(job) });
    } catch (e) {
      if (isAbort(e)) throw e;
      const msg = e instanceof Error ? e.message : String(e);
      const fb = /^FALLBACK:(\d+):(\d+)/.exec(msg);
      const noAudio = /^NOAUDIO:(\d+)/.exec(msg);
      const srcs = sourcesOf(job);
      if (noAudio) throw new Error(`${srcs[Number(noAudio[1])]?.file?.name || 'This file'} has no audio track.`);
      if (!fb) throw new Error(friendly(msg));
      const i = Number(fb[1]);
      const src = srcs[i];
      if (!src?.file) throw new Error('This audio could not be decoded.');
      opts.onProgress?.(0, 'Decoding');
      const pcm = await decodeOnPage(src.file, Number(fb[2]));
      if (job.kind === 'peaks') return computePeaks(pcm.channels, pcm.sampleRate) as T;
      const next: AudioSource = { pcm, start: src.start, end: src.end };
      if ('sources' in job) job = { ...job, sources: job.sources.map((s, k) => (k === i ? next : s)) } as AudioJob;
      else job = { ...job, source: next } as AudioJob;
    }
  }
  throw new Error('This audio could not be decoded.');
}

function friendly(msg: string): string {
  if (/memory|allocation|Array buffer|RangeError|Invalid typed array length/i.test(msg)) return 'This audio is too long to process in the browser\'s memory. Try a shorter file or selection.';
  return msg;
}

export const getPeaks = (file: File, opts: Parameters<typeof runAudio>[1] = {}) => runAudio<Peaks>({ kind: 'peaks', source: { file } }, opts);
export const analyze = (files: File[], opts: Parameters<typeof runAudio>[1] = {}) => runAudio<Measure[]>({ kind: 'analyze', sources: files.map((file) => ({ file })) }, opts);

/** Which output formats this browser can write, with a plain reason for the ones it can't. */
export interface Availability { ok: Record<OutFormat, boolean>; reasons: Partial<Record<OutFormat, string>> }
let availability: Promise<Availability> | null = null;
export function detectOutputs(): Promise<Availability> {
  return (availability ||= (async () => {
    const ok: Record<OutFormat, boolean> = { mp3: typeof WebAssembly !== 'undefined', wav: true, flac: true, m4a: false, m4r: false, ogg: false };
    const reasons: Partial<Record<OutFormat, string>> = {};
    const hasEncoder = typeof AudioEncoder !== 'undefined';
    const check = async (codec: string, sampleRate: number) => {
      if (!hasEncoder) return false;
      try { return !!(await AudioEncoder.isConfigSupported({ codec, sampleRate, numberOfChannels: 2, bitrate: 128000 })).supported; } catch { return false; }
    };
    ok.m4a = ok.m4r = (await check('mp4a.40.2', 48000)) || (await check('mp4a.40.2', 44100));
    ok.ogg = await check('opus', 48000);
    if (!ok.m4a) reasons.m4a = hasEncoder
      ? 'M4A is off: this browser has no AAC encoder (Firefox, and Chrome on Linux, ship without one). It works in Safari, and in Chrome and Edge on Mac and Windows.'
      : 'M4A is off: this browser has no WebCodecs audio encoder. Update it, or use a recent Chrome, Edge, Safari or Firefox.';
    if (!ok.ogg) reasons.ogg = hasEncoder ? 'OGG (Opus) is off: this browser cannot encode Opus.' : 'OGG (Opus) is off: this browser has no WebCodecs audio encoder.';
    if (!ok.mp3) reasons.mp3 = 'MP3 is off: this browser cannot run WebAssembly.';
    return { ok, reasons };
  })());
}

/** A labelled format select showing only formats that work here, plus a note for the missing ones. */
export function formatPicker(opts: { formats: (OutFormat | 'same')[]; value: OutFormat | 'same'; label?: string; onChange?: (v: OutFormat | 'same') => void }) {
  const sel = select(opts.formats.map((f) => ({ value: f, label: f === 'same' ? 'Same as original' : FORMATS[f].label })), opts.value);
  const note = h('p', { class: 'muted', style: 'font-size:13px', hidden: true });
  const wrap = h('div', { class: 'stack', style: 'gap:6px' }, field(opts.label || 'Save as', sel), note);
  sel.addEventListener('change', () => opts.onChange?.(sel.value as OutFormat | 'same'));
  let avail: Availability | null = null;
  const ready = detectOutputs().then((a) => {
    avail = a;
    const missing: string[] = [];
    for (const o of Array.from(sel.options)) {
      const f = o.value as OutFormat | 'same';
      if (f !== 'same' && !a.ok[f]) {
        if (a.reasons[f] && !missing.includes(a.reasons[f]!)) missing.push(a.reasons[f]!);
        o.remove();
      }
    }
    if (!Array.from(sel.options).some((o) => o.value === opts.value)) { sel.value = sel.options[0]?.value || 'mp3'; opts.onChange?.(sel.value as OutFormat); }
    note.textContent = missing.join(' ');
    note.hidden = !missing.length;
    return a;
  });
  return { el: wrap, select: sel, get value() { return sel.value as OutFormat | 'same'; }, ready, available: () => avail };
}

/** An audio player for a result or source file. */
export function player(file: Blob, label: string): HTMLElement {
  const url = URL.createObjectURL(file);
  const a = h('audio', { controls: true, preload: 'metadata', src: url, 'aria-label': label, style: 'width:100%' });
  return a;
}

export const outName = (name: string, ext: string, suffix = '') => `${baseName(name)}${suffix}.${ext}`;

export const fmtDb = (db: number, unit = 'dBFS') => (Number.isFinite(db) ? `${db >= 0 ? '+' : ''}${db.toFixed(1)} ${unit}` : 'silent');
export const fmtLufs = (l: number) => (Number.isFinite(l) ? `${l.toFixed(1)} LUFS` : 'too short or quiet');
