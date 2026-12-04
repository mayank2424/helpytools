/// <reference lib="webworker" />
/**
 * The shared audio worker for HelpyTools's audio tools: probe, waveform peaks, decode, process and encode.
 * Decoding streams through Mediabunny (WebCodecs). When this browser cannot decode a file in a worker,
 * the job fails with "FALLBACK:<source index>:<sample rate>" and the page decodes it with Web Audio instead.
 */
import { expose, type Progress } from '../../kit/worker-side';
import type { AudioJob, AudioSource, Op, EncodeResult, OutputSpec, ProcessResult, Measure } from './jobs';
import { FORMATS, pickOutputRate, DEFAULT_BITRATE } from './logic';
import { PeakBuilder, framesPerPeakFor, type Peaks } from './peaks';
import {
  type Pcm, frames, durationOf, slice, cut, applyFades, applyGain, peak, integratedLoudness, reverse, toChannels,
  resample, concat, changeSpeed, dbToGain, gainToDb, clippedSamples,
} from './dsp';
import { encodeWav } from './wav';
import { encodeFlac } from './flac';

type MB = typeof import('mediabunny');
let mbPromise: Promise<MB> | null = null;
const mb = () => (mbPromise ||= import('mediabunny'));

async function openTrack(file: File, index: number) {
  const m = await mb();
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  let track: Awaited<ReturnType<typeof input.getPrimaryAudioTrack>> = null;
  try { track = await input.getPrimaryAudioTrack(); } catch { throw new Error(`FALLBACK:${index}:0`); }
  if (!track) {
    const hasVideo = await input.getPrimaryVideoTrack().catch(() => null);
    throw new Error(hasVideo ? `NOAUDIO:${index}` : `FALLBACK:${index}:0`);
  }
  if (!(await track.canDecode())) throw new Error(`FALLBACK:${index}:${track.sampleRate}`);
  return { m, input, track };
}

/** Decode a file (or a time range of it) to planar float PCM. */
async function decodeSource(src: AudioSource, index: number, progress?: Progress): Promise<Pcm> {
  if (src.pcm) {
    const p = src.pcm;
    return src.start !== undefined || src.end !== undefined ? slice(p, src.start ?? 0, src.end ?? durationOf(p)) : p;
  }
  const { m, input, track } = await openTrack(src.file!, index);
  const sr = track.sampleRate;
  const nch = track.numberOfChannels;
  const total = await input.computeDuration([track]);
  const start = Math.max(0, src.start ?? 0);
  const end = Math.min(total, src.end ?? total);
  const want = Math.max(0, Math.round((end - start) * sr));
  let cap = want + 1024;
  let chans = Array.from({ length: nch }, () => new Float32Array(cap));
  let n = 0;
  const sink = new m.AudioSampleSink(track);
  let tmp = new Float32Array(0);
  for await (const s of sink.samples(start, end)) {
    const count = s.numberOfFrames;
    let skip = Math.max(0, Math.round((start - s.timestamp) * sr));
    if (skip >= count) { s.close(); continue; }
    let take = Math.min(count - skip, want - n);
    if (take <= 0) { s.close(); break; }
    if (n + take > cap) {
      cap = Math.ceil((n + take) * 1.25);
      chans = chans.map((c) => { const d = new Float32Array(cap); d.set(c.subarray(0, n)); return d; });
    }
    if (tmp.length < count) tmp = new Float32Array(count);
    const sc = s.numberOfChannels;
    for (let c = 0; c < nch; c++) {
      s.copyTo(tmp, { planeIndex: Math.min(c, sc - 1), format: 'f32-planar' });
      chans[c].set(tmp.subarray(skip, skip + take), n);
    }
    n += take;
    s.close();
    if (progress && want) progress(Math.min(1, n / want), 'Decoding');
    skip = 0; take = 0;
  }
  return { sampleRate: sr, channels: chans.map((c) => (c.length === n ? c : c.slice(0, n))) };
}

async function peaksOf(src: AudioSource, progress: Progress): Promise<Peaks> {
  if (src.pcm) {
    const { computePeaks } = await import('./peaks');
    return computePeaks(src.pcm.channels, src.pcm.sampleRate);
  }
  const { m, input, track } = await openTrack(src.file!, 0);
  const sr = track.sampleRate;
  const total = await input.computeDuration([track]);
  const expected = Math.ceil(total * sr);
  const fpp = framesPerPeakFor(expected);
  const b = new PeakBuilder(fpp, expected);
  const sink = new m.AudioSampleSink(track);
  let tmp: Float32Array[] = [];
  let seen = 0;
  let lastReport = 0;
  for await (const s of sink.samples()) {
    const count = s.numberOfFrames; const sc = s.numberOfChannels;
    if (tmp.length !== sc || tmp[0].length < count) tmp = Array.from({ length: sc }, () => new Float32Array(Math.max(count, 4096)));
    for (let c = 0; c < sc; c++) s.copyTo(tmp[c], { planeIndex: c, format: 'f32-planar' });
    b.add(tmp, count);
    seen += count;
    s.close();
    if (seen - lastReport > sr * 20) { lastReport = seen; progress(Math.min(0.99, seen / expected), 'Reading the waveform'); }
  }
  return { data: b.done(), framesPerPeak: fpp, sampleRate: sr, channels: track.numberOfChannels, duration: seen / sr || total };
}

function measure(p: Pcm): Measure {
  const pk = peak(p);
  return { peakDb: gainToDb(pk), lufs: integratedLoudness(p), duration: durationOf(p), sampleRate: p.sampleRate, channels: p.channels.length };
}

function applyOp(p: Pcm, op: Op, notes: string[]): Pcm {
  switch (op.op) {
    case 'slice': return slice(p, op.start, op.end);
    case 'cut': return cut(p, op.start, op.end);
    case 'fade': return applyFades(p, op.in, op.out, op.curve);
    case 'gain': return applyGain(p, dbToGain(op.db));
    case 'reverse': return reverse(p);
    case 'channels': return toChannels(p, op.n);
    case 'resample': return resample(p, op.rate);
    case 'speed': return changeSpeed(p, op.speed, op.preservePitch, op.semitones);
    case 'normalize': {
      const pk = peak(p);
      if (pk === 0) { notes.push('The audio is silent, so no gain was applied.'); return p; }
      let gainDb: number;
      if (op.mode === 'peak') gainDb = op.target - gainToDb(pk);
      else {
        const l = integratedLoudness(p);
        if (!Number.isFinite(l)) { notes.push('Too short or too quiet to measure loudness (needs 0.4 s above -70 LUFS), so no gain was applied.'); return p; }
        gainDb = op.target - l;
      }
      if (op.ceiling !== undefined && gainToDb(pk) + gainDb > op.ceiling) {
        const limited = op.ceiling - gainToDb(pk);
        notes.push(`Gain held to ${limited.toFixed(1)} dB so the peak stays at ${op.ceiling} dBFS (the target needed ${gainDb.toFixed(1)} dB).`);
        gainDb = limited;
      }
      notes.push(`Applied ${gainDb >= 0 ? '+' : ''}${gainDb.toFixed(2)} dB.`);
      return applyGain(p, dbToGain(gainDb));
    }
    default: return p;
  }
}

/** Encode PCM to the requested format. AAC and Opus go through WebCodecs, MP3 through LAME (wasm), WAV and FLAC in JS. */
async function encode(pcm: Pcm, out: OutputSpec, progress?: Progress): Promise<EncodeResult> {
  const fmt = FORMATS[out.format];
  let p = pcm;
  if (out.channels && out.channels !== p.channels.length) p = toChannels(p, out.channels);
  if (fmt.lossy && p.channels.length > 2) p = toChannels(p, 2);
  let rate = pickOutputRate(out.format, out.sampleRate || p.sampleRate);
  let bitrate = fmt.lossy ? out.bitrate || DEFAULT_BITRATE[out.format] : 0;
  if (out.format === 'wav' || out.format === 'flac') {
    p = resample(p, rate);
    const bytes = out.format === 'wav' ? encodeWav(p.channels, rate, 16) : encodeFlac(p.channels, rate, 16);
    return { bytes, sampleRate: rate, channels: p.channels.length, bitrate: 0, duration: durationOf(p) };
  }
  const m = await mb();
  const codec = out.format === 'mp3' ? 'mp3' : out.format === 'ogg' ? 'opus' : 'aac';
  if (codec === 'mp3' && !(await m.canEncodeAudio('mp3'))) {
    const { registerMp3Encoder } = await import('@mediabunny/mp3-encoder');
    registerMp3Encoder();
  }
  if (codec === 'aac') {
    // Platform AAC encoders accept only some rate, channel and bitrate combinations: try the closest that works.
    const tries: [number, number, number][] = [];
    for (const r of [rate, 48000, 44100]) for (const c of [p.channels.length, 2]) for (const b of [bitrate, 128000]) tries.push([r, c, b]);
    let found: [number, number, number] | null = null;
    for (const t of tries) if (await m.canEncodeAudio('aac', { sampleRate: t[0], numberOfChannels: t[1], bitrate: t[2] })) { found = t; break; }
    if (!found) throw new Error('This browser cannot encode AAC, so M4A is not available here. Choose MP3 instead.');
    [rate, , bitrate] = found;
    if (found[1] !== p.channels.length) p = toChannels(p, found[1]);
  } else if (!(await m.canEncodeAudio(codec, { sampleRate: rate, numberOfChannels: p.channels.length, bitrate }))) {
    throw new Error(codec === 'opus' ? 'This browser cannot encode Opus, so OGG is not available here. Choose MP3 instead.' : 'The MP3 encoder could not start in this browser.');
  }
  p = resample(p, rate);
  const format = out.format === 'mp3' ? new m.Mp3OutputFormat() : out.format === 'ogg' ? new m.OggOutputFormat() : new m.Mp4OutputFormat({ fastStart: 'in-memory' });
  const target = new m.BufferTarget();
  const output = new m.Output({ format, target });
  const source = new m.AudioSampleSource({ codec, bitrate });
  output.addAudioTrack(source);
  await output.start();
  const nch = p.channels.length;
  const total = frames(p);
  const CH = 8192;
  for (let off = 0; off < total; off += CH) {
    const len = Math.min(CH, total - off);
    const data = new Float32Array(len * nch);
    for (let c = 0; c < nch; c++) data.set(p.channels[c].subarray(off, off + len), c * len);
    const sample = new m.AudioSample({ data, format: 'f32-planar', numberOfChannels: nch, sampleRate: rate, timestamp: off / rate });
    await source.add(sample);
    sample.close();
    if (progress && (off / CH) % 20 === 0) progress(off / total, 'Encoding');
  }
  source.close();
  await output.finalize();
  return { bytes: new Uint8Array(target.buffer!), sampleRate: rate, channels: nch, bitrate, duration: total / rate };
}

/** Streaming conversion with Mediabunny (keeps memory low for long files). Returns null when it cannot be used. */
async function convertStreaming(src: AudioSource, out: OutputSpec, progress: Progress): Promise<EncodeResult | null> {
  if (!src.file || out.format === 'flac') return null;
  const { m, input, track } = await openTrack(src.file, 0);
  const fmt = FORMATS[out.format];
  const nch = out.channels || Math.min(fmt.lossy ? 2 : 8, track.numberOfChannels);
  let rate = pickOutputRate(out.format, out.sampleRate || track.sampleRate);
  let bitrate = fmt.lossy ? out.bitrate || DEFAULT_BITRATE[out.format] : undefined;
  const codec = out.format === 'mp3' ? 'mp3' : out.format === 'ogg' ? 'opus' : out.format === 'wav' ? 'pcm-s16' : 'aac';
  if (codec === 'mp3' && !(await m.canEncodeAudio('mp3'))) { const { registerMp3Encoder } = await import('@mediabunny/mp3-encoder'); registerMp3Encoder(); }
  if (codec === 'aac' || codec === 'opus') {
    if (!(await m.canEncodeAudio(codec, { sampleRate: rate, numberOfChannels: nch, bitrate }))) {
      if (codec === 'aac' && await m.canEncodeAudio('aac', { sampleRate: 48000, numberOfChannels: nch, bitrate })) rate = 48000;
      else if (codec === 'aac' && await m.canEncodeAudio('aac', { sampleRate: 44100, numberOfChannels: nch, bitrate })) rate = 44100;
      else return null;
    }
  }
  const format = out.format === 'mp3' ? new m.Mp3OutputFormat() : out.format === 'ogg' ? new m.OggOutputFormat() : out.format === 'wav' ? new m.WavOutputFormat() : new m.Mp4OutputFormat({ fastStart: 'in-memory' });
  const target = new m.BufferTarget();
  const output = new m.Output({ format, target });
  const conversion = await m.Conversion.init({
    input, output, showWarnings: false,
    video: { discard: true },
    audio: { codec, sampleRate: rate, numberOfChannels: nch, forceTranscode: true, ...(bitrate ? { bitrate } : {}) },
  });
  if (!conversion.isValid) return null;
  conversion.onProgress = (pr) => progress(pr, 'Converting');
  await conversion.execute();
  const duration = await input.computeDuration([track]).catch(() => 0);
  bitrate = bitrate || 0;
  return { bytes: new Uint8Array(target.buffer!), sampleRate: rate, channels: nch, bitrate, duration };
}

async function run(job: AudioJob, progress: Progress): Promise<unknown> {
  switch (job.kind) {
    case 'peaks': return peaksOf(job.source, progress);
    case 'decode': return decodeSource(job.source, 0, progress);
    case 'analyze': {
      const out: Measure[] = [];
      for (let i = 0; i < job.sources.length; i++) { out.push(measure(await decodeSource(job.sources[i], i))); progress((i + 1) / job.sources.length, 'Measuring'); }
      return out;
    }
    case 'convert': {
      const fast = await convertStreaming(job.source, job.output, progress);
      if (fast) return fast;
      const pcm = await decodeSource(job.source, 0, (p) => progress(p * 0.5, 'Decoding'));
      return encode(pcm, job.output, (p) => progress(0.5 + p * 0.5, 'Encoding'));
    }
    case 'process': {
      const pcms: Pcm[] = [];
      for (let i = 0; i < job.sources.length; i++) pcms.push(await decodeSource(job.sources[i], i, (p) => progress(((i + p) / job.sources.length) * 0.4, 'Decoding')));
      const notes: string[] = [];
      const join = job.ops.find((o) => o.op === 'concat');
      let p = join && join.op === 'concat' ? concat(pcms, { gap: join.gap, crossfade: join.crossfade }) : pcms[0];
      const before = job.measure ? measure(p) : undefined;
      progress(0.45, 'Processing');
      for (const op of job.ops) if (op.op !== 'concat') p = applyOp(p, op, notes);
      const after = job.measure ? measure(p) : undefined;
      const clipped = clippedSamples(p);
      if (!frames(p)) throw new Error('The result is empty. Check the selection and try again.');
      const enc = await encode(p, job.output, (x) => progress(0.5 + x * 0.5, 'Encoding'));
      const res: ProcessResult = { ...enc, notes, before, after, clipped, inputDurations: pcms.map(durationOf) };
      return res;
    }
  }
}

expose<AudioJob, unknown>(run, (r) => {
  const t: Transferable[] = [];
  const v = r as { bytes?: Uint8Array; data?: Float32Array; channels?: unknown };
  if (v && v.bytes) t.push(v.bytes.buffer);
  if (v && v.data instanceof Float32Array) t.push(v.data.buffer);
  if (v && Array.isArray(v.channels)) for (const c of v.channels) if (c instanceof Float32Array) t.push(c.buffer);
  return t;
});
