/// <reference lib="webworker" />
/**
 * The video batch's worker. Every job streams the input through mediabunny's BlobSource, so big files are read in
 * pieces rather than loaded whole, and encodes with the browser's own WebCodecs encoders.
 */
import { expose, type Progress } from '../../kit/worker-side';
import {
  Input, ALL_FORMATS, BlobSource, Output, BufferTarget, Conversion, Quality,
  Mp4OutputFormat, MovOutputFormat, WebMOutputFormat, MkvOutputFormat, Mp3OutputFormat, WavOutputFormat,
  CanvasSink, AudioSampleSink, EncodedPacketSink, EncodedVideoPacketSource, EncodedAudioPacketSource,
  VideoSampleSource, AudioSampleSource, VideoSample, AudioSample, canEncodeAudio,
  QTFF, WebMInputFormat, MatroskaInputFormat,
  type InputVideoTrack, type InputAudioTrack, type InputTrack, type OutputFormat, type ConversionVideoOptions,
  type ConversionAudioOptions, type EncodedPacket, type VideoCodec, type AudioCodec,
} from 'mediabunny';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import type {
  MediaJob, ConvertJob, ProbeJob, FramesJob, GifJob, MergeJob, GifToVideoJob, PcmJob, RemuxJob, JobResult, MediaInfo,
  TrackInfo, OutKind, OutputFile, PcmResult, ACodec,
} from './jobs';
import { mapKeptTime, overlapWithKept, even, frameTimes, formatTimecode, codecLabel } from './logic';
import { LinearResampler, TimeStretcher, remix, keepFrame } from '../change-video-speed/logic';
import { fontPx, wrapText, cueAt } from '../burn-subtitles/logic';
import { gifDelays, buildAnimatedWebp, projectSize } from '../video-to-gif/logic';
import { parseGif, composeFrames, loopText, gifDurationMs } from '../gif-to-video/logic';

/* ------------------------------------------------ encoder use counters */

// Count encoders the browser actually creates, so the statement can say "copied" or "re-encoded" truthfully.
const used = { video: 0, audio: 0 };
const g = self as unknown as Record<string, unknown>;
for (const [key, slot] of [['VideoEncoder', 'video'], ['AudioEncoder', 'audio']] as const) {
  const Orig = g[key] as (new (init: unknown) => object) | undefined;
  if (typeof Orig !== 'function') continue;
  const Wrapped = class extends (Orig as new (init: unknown) => object) {
    constructor(init: unknown) { super(init); used[slot]++; }
  };
  Object.assign(Wrapped, { isConfigSupported: (Orig as unknown as { isConfigSupported: unknown }).isConfigSupported?.bind(Orig) });
  g[key] = Wrapped;
}

class UserError extends Error {}

const extOf = (n: string) => (n.lastIndexOf('.') > 0 ? n.slice(n.lastIndexOf('.') + 1).toLowerCase() : '');
const stem = (n: string) => (n.lastIndexOf('.') > 0 ? n.slice(0, n.lastIndexOf('.')) : n);
const LEGACY = new Set(['avi', 'wmv', 'flv', 'mpg', 'mpeg', 'm2v', 'vob', 'asf', 'rm', 'rmvb', 'divx', 'ogv', '3g2', 'f4v', 'mts', 'm2ts', 'ts']);

function unreadable(file: File): string {
  const ext = extOf(file.name);
  if (LEGACY.has(ext)) return `${file.name} is a ${ext.toUpperCase()} file, which the browser can't open directly. Use Convert legacy video to turn it into an MP4 first.`;
  return `${file.name} could not be read as a video. It may be damaged or not a video file. This tool opens MP4, MOV, WebM and MKV.`;
}

async function openInput(file: Blob & { name?: string }): Promise<Input> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  let ok = false;
  try { ok = await input.canRead(); } catch { ok = false; }
  if (!ok) throw new UserError(unreadable(file as File));
  try { await input.getTracks(); } catch { throw new UserError(unreadable(file as File)); }
  return input;
}

async function needVideo(input: Input, file: File): Promise<InputVideoTrack> {
  const vt = await input.getPrimaryVideoTrack();
  if (!vt) throw new UserError(`${file.name} has no video track. It looks like an audio file.`);
  if (!(await vt.canDecode())) {
    const c = await vt.getCodec();
    throw new UserError(`The video in ${file.name} uses ${codecLabel(c)}, which this browser can't decode. Try another browser, or Convert legacy video.`);
  }
  return vt;
}

/* --------------------------------------------------------------- probe */

const internalId = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number') return String(v);
  return null;
};

async function probe(input: Input, file: Blob & { name?: string }, deep = false): Promise<MediaInfo> {
  const fmt = await input.getFormat();
  const tracks = await input.getTracks();
  let duration = 0;
  try { duration = await input.computeDuration(); } catch { duration = (await input.getDurationFromMetadata().catch(() => null)) || 0; }
  const out: TrackInfo[] = [];
  for (const t of tracks) {
    const type = t.type as TrackInfo['type'];
    const base: TrackInfo = {
      id: t.id, type,
      codec: (await t.getCodec().catch(() => null)) as string | null,
      codecString: await t.getCodecParameterString().catch(() => null),
      internalCodec: internalId(await t.getInternalCodecId().catch(() => null)),
      language: await t.getLanguageCode().catch(() => 'und'),
      name: await t.getName().catch(() => null),
      duration: await t.computeDuration().catch(() => null),
      bitrate: null, packets: null,
    };
    if (deep) {
      const st = await t.computePacketStats().catch(() => null);
      if (st) { base.bitrate = Number.isFinite(st.averageBitrate) ? Math.round(st.averageBitrate) : null; base.packets = st.packetCount; }
    } else base.bitrate = await t.getAverageBitrate().catch(() => null);
    if (t.isVideoTrack()) {
      const fr = await t.computeFrameRateMetrics({ targetPacketCount: deep ? 1024 : 120 }).catch(() => null);
      const cs = await t.getColorSpace().catch(() => ({} as VideoColorSpaceInit));
      const par = await t.getPixelAspectRatio().catch(() => ({ num: 1, den: 1 }));
      base.video = {
        codedWidth: await t.getCodedWidth(), codedHeight: await t.getCodedHeight(),
        displayWidth: await t.getDisplayWidth(), displayHeight: await t.getDisplayHeight(),
        rotation: await t.getRotation().catch(() => 0), flip: await t.getFlip().catch(() => false),
        pixelAspect: `${par.num}:${par.den}`,
        fps: fr ? Math.round(fr.bestGuessFrameRate * 1000) / 1000 : null,
        constantFps: fr ? fr.frameRateIsConstant : null,
        hdr: await t.hasHighDynamicRange().catch(() => false),
        alpha: await t.canBeTransparent().catch(() => false),
        primaries: cs.primaries ?? null, transfer: cs.transfer ?? null, matrix: cs.matrix ?? null, fullRange: cs.fullRange ?? null,
      };
    } else if (t.isAudioTrack()) {
      base.audio = { sampleRate: await t.getSampleRate(), channels: await t.getNumberOfChannels() };
    }
    out.push(base);
  }
  const tags: Record<string, string> = {};
  try {
    const mt = await input.getMetadataTags();
    for (const k of ['title', 'artist', 'album', 'comment', 'description', 'genre'] as const) if (mt[k]) tags[k] = String(mt[k]);
    if (mt.date) tags.date = mt.date.toISOString();
    if (mt.creationTime) tags.created = mt.creationTime.toISOString();
  } catch { /* no tags */ }
  const v = out.find((t) => t.type === 'video');
  const a = out.find((t) => t.type === 'audio');
  let mime = '';
  try { mime = await input.getMimeType(); } catch { mime = fmt.mimeType; }
  return {
    name: (file as File).name || 'output', size: file.size, container: fmt.name, mime, duration,
    bitrate: duration > 0 ? Math.round((file.size * 8) / duration) : null,
    tracks: out, tags,
    width: v?.video?.displayWidth || 0, height: v?.video?.displayHeight || 0,
    vcodec: v?.codec ?? null, acodec: a?.codec ?? null, fps: v?.video?.fps ?? null,
  };
}

/* ------------------------------------------------------------- outputs */

function formatFor(kind: Exclude<OutKind, 'same'>): OutputFormat {
  switch (kind) {
    case 'mp4': return new Mp4OutputFormat({ fastStart: 'in-memory' });
    case 'm4a': return new Mp4OutputFormat({ fastStart: 'in-memory' });
    case 'mov': return new MovOutputFormat({ fastStart: 'in-memory' });
    case 'webm': return new WebMOutputFormat();
    case 'mkv': return new MkvOutputFormat();
    case 'mp3': return new Mp3OutputFormat();
    case 'wav': return new WavOutputFormat();
  }
}

const MIME: Record<Exclude<OutKind, 'same'>, string> = {
  mp4: 'video/mp4', m4a: 'audio/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', mp3: 'audio/mpeg', wav: 'audio/wav',
};

async function resolveKind(input: Input, kind: OutKind): Promise<Exclude<OutKind, 'same'>> {
  if (kind !== 'same') return kind;
  const f = await input.getFormat();
  if (f === QTFF) return 'mov';
  if (f instanceof WebMInputFormat) return 'webm';
  if (f instanceof MatroskaInputFormat) return 'mkv';
  return 'mp4';
}

let mp3Ready: Promise<void> | null = null;
async function ensureMp3() {
  if (await canEncodeAudio('mp3')) return;
  mp3Ready ??= import('@mediabunny/mp3-encoder').then((m) => m.registerMp3Encoder());
  await mp3Ready;
}

/** Pick the audio codec for a container, preferring the most compatible one this browser can encode. */
async function audioCodecFor(kind: Exclude<OutKind, 'same'>, wanted?: ACodec): Promise<{ codec: AudioCodec; note?: string }> {
  if (wanted === 'mp3' || kind === 'mp3') { await ensureMp3(); return { codec: 'mp3' }; }
  if (kind === 'wav' || wanted === 'pcm-s16') return { codec: 'pcm-s16' };
  if (kind === 'webm') return { codec: 'opus' };
  if (wanted === 'opus') return { codec: 'opus' };
  if (await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 })) return { codec: 'aac' };
  if (kind === 'm4a') return { codec: 'aac' };
  return { codec: 'opus', note: 'This browser has no AAC encoder, so any re-encoded sound is Opus. It plays in browsers and VLC, but some older players skip it.' };
}

const reasonText: Record<string, string> = {
  undecodable_source_codec: "uses a codec this browser can't decode",
  unknown_source_codec: 'uses a codec that is not recognised',
  no_encodable_target_codec: "can't be encoded into this format by this browser",
  max_track_count_reached: 'does not fit in this format',
  max_track_count_of_type_reached: 'is an extra track this format does not keep',
  cannot_copy: 'cannot be copied without re-encoding',
  unknown_maximum_packet_count: 'has an unknown length',
};

/* ------------------------------------------------------------- convert */

function audioPlanar(sample: AudioSample): Float32Array[] {
  const out: Float32Array[] = [];
  for (let c = 0; c < sample.numberOfChannels; c++) {
    const buf = new Float32Array(sample.numberOfFrames);
    sample.copyTo(buf, { planeIndex: c, format: 'f32-planar' });
    out.push(buf);
  }
  return out;
}

function planarSample(planar: Float32Array[], sampleRate: number, timestamp: number): AudioSample | null {
  const n = planar[0]?.length || 0;
  if (!n) return null;
  const data = new Float32Array(n * planar.length);
  planar.forEach((p, c) => data.set(p, c * n));
  return new AudioSample({ data, format: 'f32-planar', numberOfChannels: planar.length, sampleRate, timestamp });
}

async function convert(job: ConvertJob, progress: Progress): Promise<JobResult> {
  const input = await openInput(job.file);
  const inInfo = await probe(input, job.file);
  const kind = await resolveKind(input, job.out);
  const audioOnly = kind === 'm4a' || kind === 'mp3' || kind === 'wav';
  const vt = await input.getPrimaryVideoTrack();
  const at = await input.getPrimaryAudioTrack();
  if (audioOnly && !at) throw new UserError(`${job.file.name} has no sound track to extract.`);
  if (!audioOnly && !vt) throw new UserError(`${job.file.name} has no video track. It looks like an audio file.`);
  if (vt && !audioOnly && !(await vt.canDecode()) && (job.video?.forceTranscode || job.keep || job.speed || job.subtitles)) await needVideo(input, job.file);
  const notes: string[] = [];
  const v = job.video || {};
  const a = job.audio || {};
  const duration = inInfo.duration;
  const start = job.keep ? job.keep[0][0] : job.trim?.start ?? 0;
  const end = job.keep ? job.keep[job.keep.length - 1][1] : job.trim?.end ?? duration;
  const keepRel = job.keep?.map(([s, e]) => [s - start, e - start] as [number, number]);
  const { codec: aCodec, note: aNote } = await audioCodecFor(kind, a.codec);

  // Video options.
  let video: ConversionVideoOptions = { discard: true };
  if (!audioOnly && !v.discard) {
    video = {
      codec: (v.codec || (kind === 'webm' ? 'vp9' : kind === 'mkv' ? undefined : 'avc')) as VideoCodec | undefined,
      width: v.width, height: v.height, fit: v.width && v.height ? 'fill' : undefined,
      frameRate: v.frameRate, rotate: v.rotate, flip: v.flip, crop: v.crop,
      forceTranscode: v.forceTranscode || !!job.exact,
      allowTransformationMetadata: v.allowMetadata ?? true,
    };
    if (v.bitrate) video.quality = new Quality({ bitrate: v.bitrate, bitrateMode: 'variable' });
    else if (v.quality) video.quality = new Quality(v.quality);
    // Keep a codec that the source already has when no codec was asked for and the container takes it.
    if (!v.codec && vt && formatFor(kind).getSupportedVideoCodecs().includes((await vt.getCodec()) as VideoCodec) && !v.quality && !v.bitrate) {
      video.codec = (await vt.getCodec()) as VideoCodec;
    }
    if (keepRel) {
      video.process = (s) => {
        const m = mapKeptTime(keepRel, s.timestamp + 1e-6);
        if (m === null) return null;
        s.setTimestamp(m);
        return s;
      };
    }
    if (job.speed) {
      const f = job.speed.factor;
      let last: number | null = null;
      const max = job.speed.maxFps;
      video.process = (s) => {
        const t = s.timestamp / f;
        if (!keepFrame(t, last, max)) return null;
        last = t;
        s.setTimestamp(t);
        s.setDuration(Math.max(1 / max, s.duration / f));
        return s;
      };
    }
    if (job.subtitles) {
      const { cues, style } = job.subtitles;
      let canvas: OffscreenCanvas | null = null;
      let ctx: OffscreenCanvasRenderingContext2D | null = null;
      video.process = (s) => {
        const w = s.displayWidth;
        const h = s.displayHeight;
        if (!canvas || canvas.width !== w || canvas.height !== h) { canvas = new OffscreenCanvas(w, h); ctx = canvas.getContext('2d')!; }
        const c = ctx!;
        s.draw(c, 0, 0, w, h);
        const cue = cueAt(cues, s.timestamp + start + 1e-4);
        if (cue) drawCue(c, w, h, cue.text, style);
        return canvas;
      };
    }
  }

  // Audio options.
  let audio: ConversionAudioOptions = { discard: true };
  const dropAudio = a.discard || (job.speed && job.speed.audio === 'drop');
  if (at && !dropAudio) {
    audio = { codec: aCodec, forceTranscode: a.forceTranscode || !!job.exact, numberOfChannels: a.numberOfChannels, sampleRate: a.sampleRate };
    if (a.bitrate) audio.quality = new Quality({ bitrate: a.bitrate });
    if (aCodec !== (await at.getCodec()) && aNote && !audioOnly) notes.push(aNote);
    if (keepRel) {
      audio.process = (s) => {
        const t0 = s.timestamp;
        const pieces = overlapWithKept(keepRel, t0, t0 + s.duration);
        if (!pieces.length) return null;
        return pieces.map(([p0, p1]) => {
          const sub = s.trim(Math.round((p0 - t0) * s.sampleRate), Math.min(s.numberOfFrames, Math.round((p1 - t0) * s.sampleRate)));
          sub.setTimestamp(mapKeptTime(keepRel, p0 + 1e-7) ?? 0);
          return sub;
        });
      };
    }
    if (job.speed) {
      const f = job.speed.factor;
      const mode = job.speed.audio;
      let stretch: TimeStretcher | null = null;
      let resamp: LinearResampler | null = null;
      let cursor: number | null = null; // output frames written
      const audioEnd = Math.min(end, (await at.computeDuration().catch(() => end))) - start;
      audio.process = (s) => {
        const sr = s.sampleRate;
        const ch = s.numberOfChannels;
        if (cursor === null) cursor = Math.round((s.timestamp / f) * sr);
        const planar = audioPlanar(s);
        let outp: Float32Array[];
        if (mode === 'pitch') { resamp ??= new LinearResampler(ch, f); outp = resamp.push(planar); }
        else {
          stretch ??= new TimeStretcher(ch, sr, f);
          outp = stretch.push(planar);
          if (s.timestamp + s.duration >= audioEnd - 0.03) {
            const tail = stretch.flush();
            const total = outp[0].length + tail[0].length;
            outp = outp.map((p, c) => { const m = new Float32Array(total); m.set(p); m.set(tail[c], p.length); return m; });
          }
        }
        const sample = planarSample(outp, sr, cursor / sr);
        cursor += outp[0].length;
        return sample;
      };
    }
  } else if (!at && a.discard) notes.push(`${job.file.name} had no sound to begin with.`);

  const trim = job.keep || job.trim ? { start, end } : undefined;
  let bitrateNow = v.bitrate;
  for (let attempt = 0; ; attempt++) {
    used.video = 0; used.audio = 0;
    const output = new Output({ format: formatFor(kind), target: new BufferTarget() });
    const conversion = await Conversion.init({
      input, output, video, audio, trim, copy: job.exact ? false : {}, showWarnings: false, tracks: 'primary',
    });
    if (!conversion.isValid) {
      const why = conversion.discardedTracks.filter((d) => d.reason !== 'discarded_by_user')
        .map((d) => `the ${d.track.type} track ${reasonText[d.reason] || 'could not be used'}`);
      throw new UserError(`Could not make this file from ${job.file.name}: ${why.join(', ') || 'nothing left to write'}.`);
    }
    for (const d of conversion.discardedTracks) {
      if (d.reason !== 'discarded_by_user') notes.push(`The ${d.track.type} track was left out: it ${reasonText[d.reason] || 'could not be used'}.`);
    }
    const label = attempt ? 'Second pass to hit the target size' : undefined;
    conversion.onProgress = (p) => progress(p, label);
    await conversion.execute();
    const buffer = (output.target as BufferTarget).buffer!;
    const mime = MIME[kind];
    const blob = new Blob([buffer], { type: mime });
    if (job.targetBytes && bitrateNow && blob.size > job.targetBytes * 1.03 && attempt < 2) {
      const audioBytes = at && !dropAudio ? ((a.bitrate || 128_000) * (end - start)) / 8 : 0;
      const k = Math.max(0.3, (job.targetBytes - audioBytes) / Math.max(1, blob.size - audioBytes)) * 0.95;
      bitrateNow = Math.max(60_000, Math.floor(bitrateNow * k));
      video.quality = new Quality({ bitrate: bitrateNow, bitrateMode: 'variable' });
      notes.push('The first pass came out over the target, so it was encoded again at a lower bitrate.');
      continue;
    }
    const name = `${stem(job.file.name)}${job.suffix ?? ''}.${kind}`;
    const outFile = new File([blob], name, { type: mime });
    const outInput = await openInput(outFile).catch(() => null);
    const info = outInput ? await probe(outInput, outFile) : null;
    const vMethod: JobResult['video'] = audioOnly || video.discard ? 'none'
      : used.video ? 're-encoded'
        : (v.rotate || v.flip) ? 'rotation flag' : 'copied';
    const aMethod: JobResult['audio'] = !at || audio.discard ? 'none' : used.audio || (info?.acodec && info.acodec !== (await at.getCodec())) || job.speed || job.keep ? 're-encoded' : 'copied';
    return { files: [{ blob, name, mime }], info, input: inInfo, video: vMethod, audio: aMethod, notes, extra: { bitrate: bitrateNow ?? null } };
  }
}

function drawCue(c: OffscreenCanvasRenderingContext2D, w: number, h: number, text: string, style: { size: number; position: 'bottom' | 'top'; box: boolean; color: string }) {
  const px = fontPx(Math.min(w, h * 16 / 9) * 9 / 16, style.size);
  c.font = `600 ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const lines = wrapText(text, w * 0.86, (s) => c.measureText(s).width);
  const lh = px * 1.25;
  const margin = Math.round(h * 0.06);
  const blockH = lines.length * lh;
  let y = style.position === 'top' ? margin + px : h - margin - blockH + px;
  for (const line of lines) {
    const tw = c.measureText(line).width;
    if (style.box) {
      c.fillStyle = 'rgba(0,0,0,0.72)';
      c.fillRect(w / 2 - tw / 2 - px * 0.35, y - px * 1.0, tw + px * 0.7, lh);
    } else {
      c.lineWidth = Math.max(2, px / 7);
      c.strokeStyle = 'rgba(0,0,0,0.9)';
      c.lineJoin = 'round';
      c.strokeText(line, w / 2, y);
    }
    c.fillStyle = style.color;
    c.fillText(line, w / 2, y);
    y += lh;
  }
}

/* -------------------------------------------------------------- frames */

async function frames(job: FramesJob, progress: Progress): Promise<JobResult> {
  const input = await openInput(job.file);
  const vt = await needVideo(input, job.file);
  const inInfo = await probe(input, job.file);
  const type = `image/${job.format}`;
  const ext = job.format === 'jpeg' ? 'jpg' : job.format;
  const sheet = job.sheet;
  const width = sheet ? sheet.thumbWidth : job.width;
  const sink = new CanvasSink(vt, { width: width ? even(width) : undefined, poolSize: sheet ? 0 : 2 });
  const files: OutputFile[] = [];
  const thumbs: { canvas: OffscreenCanvas; t: number }[] = [];
  let i = 0;
  for await (const wc of sink.canvasesAtTimestamps(job.times)) {
    const t = job.times[i++];
    progress(i / job.times.length, `Frame ${i} of ${job.times.length}`);
    if (!wc) continue;
    const cv = wc.canvas as OffscreenCanvas;
    if (sheet) { thumbs.push({ canvas: cv, t }); continue; }
    const blob = await cv.convertToBlob({ type, quality: job.quality ?? 0.92 });
    files.push({ blob, name: `${stem(job.file.name)}-${formatTimecode(t).replace(/[:.]/g, '-')}.${ext}`, mime: blob.type || type });
  }
  if (sheet) {
    if (!thumbs.length) throw new UserError('No frames could be read from this video.');
    const tw = thumbs[0].canvas.width;
    const th = thumbs[0].canvas.height;
    const cols = Math.min(sheet.columns, thumbs.length);
    const rows = Math.ceil(thumbs.length / cols);
    const pad = 8;
    const label = sheet.labels ? Math.max(14, Math.round(tw / 12)) + 6 : 0;
    const head = 34;
    const W = cols * tw + (cols + 1) * pad;
    const H = head + rows * (th + label) + (rows + 1) * pad;
    const big = new OffscreenCanvas(W, H);
    const c = big.getContext('2d')!;
    c.fillStyle = '#FBF9F4';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#1B1A17';
    c.font = '600 15px ui-monospace, Menlo, monospace';
    c.textBaseline = 'middle';
    c.fillText(`${job.file.name}  ${inInfo.width}x${inInfo.height}  ${formatTimecode(inInfo.duration)}`.slice(0, Math.floor(W / 9)), pad, head / 2 + 2);
    thumbs.forEach(({ canvas, t }, k) => {
      const x = pad + (k % cols) * (tw + pad);
      const y = head + pad + Math.floor(k / cols) * (th + label + pad);
      c.drawImage(canvas, x, y);
      if (sheet.labels) {
        c.fillStyle = '#4A463D';
        c.font = `500 ${Math.max(11, Math.round(tw / 14))}px ui-monospace, Menlo, monospace`;
        c.fillText(formatTimecode(t), x, y + th + label / 2);
      }
    });
    const blob = await big.convertToBlob({ type, quality: job.quality ?? 0.9 });
    files.push({ blob, name: `${stem(job.file.name)}-contact-sheet.${ext}`, mime: blob.type || type });
  }
  return { files, info: null, input: inInfo, video: 'none', audio: 'none', notes: [] };
}

/* ----------------------------------------------------------------- gif */

async function gif(job: GifJob, progress: Progress): Promise<JobResult> {
  const input = await openInput(job.file);
  const vt = await needVideo(input, job.file);
  const inInfo = await probe(input, job.file);
  const all = frameTimes(job.start, job.end, job.fps);
  const delays = gifDelays(job.fps, all.length);
  const sink = new CanvasSink(vt, { width: even(job.width), poolSize: 2 });
  const pick = (n: number) => (all.length <= n ? all.map((_, i) => i) : Array.from({ length: n }, (_, i) => Math.floor((i * (all.length - 1)) / (n - 1))));
  const est = job.estimateOnly;
  const idx = est ? pick(4) : all.map((_, i) => i);
  const times = idx.map((i) => all[i]);

  if (job.format === 'webp') {
    const stills: { webp: Uint8Array; durationMs: number }[] = [];
    let w = 0;
    let h = 0;
    let k = 0;
    for await (const wc of sink.canvasesAtTimestamps(times)) {
      const i = idx[k++];
      if (!est) progress(k / times.length, `Frame ${k} of ${times.length}`);
      if (!wc) continue;
      const cv = wc.canvas as OffscreenCanvas;
      w = cv.width; h = cv.height;
      const blob = await cv.convertToBlob({ type: 'image/webp', quality: 0.8 });
      if (blob.type !== 'image/webp') throw new UserError("This browser can't encode WebP images, so animated WebP is not available here. Choose GIF instead.");
      stills.push({ webp: new Uint8Array(await blob.arrayBuffer()), durationMs: delays[i] * 10 });
    }
    if (!stills.length) throw new UserError('No frames could be read from this part of the video.');
    if (est) {
      const bytes = stills.reduce((n, s) => n + s.webp.length, 0);
      return { files: [], info: null, input: inInfo, video: 'none', audio: 'none', notes: [], extra: { estimate: projectSize(bytes, stills.length, all.length, 60), frames: all.length, width: w, height: h } };
    }
    const out = buildAnimatedWebp(stills, w, h, job.loop < 0 ? 1 : job.loop === 0 ? 0 : job.loop + 1);
    const blob = new Blob([out as BlobPart], { type: 'image/webp' });
    return { files: [{ blob, name: `${stem(job.file.name)}.webp`, mime: 'image/webp' }], info: null, input: inInfo, video: 'none', audio: 'none', notes: [], extra: { frames: stills.length, width: w, height: h } };
  }

  // Palette pass: sample up to 12 frames for one shared palette, which keeps colours steady and the file small.
  const sampleIdx = pick(12).map((i) => all[i]);
  const parts: Uint8ClampedArray[] = [];
  let W = 0;
  let H = 0;
  for await (const wc of sink.canvasesAtTimestamps(sampleIdx)) {
    if (!wc) continue;
    const cv = wc.canvas as OffscreenCanvas;
    W = cv.width; H = cv.height;
    parts.push(cv.getContext('2d')!.getImageData(0, 0, W, H).data);
  }
  if (!parts.length) throw new UserError('No frames could be read from this part of the video.');
  const joined = new Uint8ClampedArray(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { joined.set(p, o); o += p.length; }
  const palette = quantize(joined, job.colors, { format: 'rgb565' });
  const enc = GIFEncoder();
  let k = 0;
  for await (const wc of sink.canvasesAtTimestamps(times)) {
    const i = idx[k];
    k++;
    if (!est) progress(k / times.length, `Frame ${k} of ${times.length}`);
    if (!wc) continue;
    const cv = wc.canvas as OffscreenCanvas;
    const data = cv.getContext('2d')!.getImageData(0, 0, W, H).data;
    const index = applyPalette(data, palette, 'rgb565');
    enc.writeFrame(index, W, H, { palette: k === 1 ? palette : undefined, delay: delays[i] * 10, repeat: job.loop });
  }
  enc.finish();
  const bytes = enc.bytes();
  if (est) return { files: [], info: null, input: inInfo, video: 'none', audio: 'none', notes: [], extra: { estimate: projectSize(bytes.length, times.length, all.length), frames: all.length, width: W, height: H } };
  const blob = new Blob([bytes as BlobPart], { type: 'image/gif' });
  return { files: [{ blob, name: `${stem(job.file.name)}.gif`, mime: 'image/gif' }], info: null, input: inInfo, video: 'none', audio: 'none', notes: [], extra: { frames: all.length, width: W, height: H } };
}

/* --------------------------------------------------------------- merge */

async function sameBytes(a?: AllowSharedBufferSource, b?: AllowSharedBufferSource) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  const x = new Uint8Array(a instanceof ArrayBuffer ? a : (a as ArrayBufferView).buffer, a instanceof ArrayBuffer ? 0 : (a as ArrayBufferView).byteOffset, a.byteLength);
  const y = new Uint8Array(b instanceof ArrayBuffer ? b : (b as ArrayBufferView).buffer, b instanceof ArrayBuffer ? 0 : (b as ArrayBufferView).byteOffset, b.byteLength);
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

async function* interleaved(streams: { track: InputTrack; kind: 'v' | 'a' }[]) {
  const its = streams.map((s) => ({ ...s, it: new EncodedPacketSink(s.track).packets()[Symbol.asyncIterator](), head: null as EncodedPacket | null, done: false }));
  for (const s of its) { const r = await s.it.next(); s.done = !!r.done; s.head = r.done ? null : r.value; }
  for (;;) {
    const live = its.filter((s) => !s.done && s.head);
    if (!live.length) return;
    const s = live.reduce((m, x) => (x.head!.timestamp < m.head!.timestamp ? x : m));
    yield { kind: s.kind, packet: s.head! };
    const r = await s.it.next();
    s.done = !!r.done;
    s.head = r.done ? null : r.value;
  }
}

async function merge(job: MergeJob, progress: Progress): Promise<JobResult> {
  if (job.files.length < 2) throw new UserError('Add at least two clips to merge.');
  const inputs: Input[] = [];
  const infos: MediaInfo[] = [];
  const vts: InputVideoTrack[] = [];
  const ats: (InputAudioTrack | null)[] = [];
  for (const f of job.files) {
    const input = await openInput(f);
    inputs.push(input);
    vts.push(await needVideo(input, f));
    ats.push(await input.getPrimaryAudioTrack());
    infos.push(await probe(input, f));
  }
  const total = infos.reduce((n, i) => n + i.duration, 0);
  const kind = job.out;
  const format = formatFor(kind);
  const notes: string[] = [];

  // Fast path: identical codec settings everywhere, so packets can be joined without re-encoding.
  let canCopy = job.mode === 'auto' && !job.width;
  if (canCopy) {
    const c0 = await vts[0].getDecoderConfig();
    canCopy = !!c0 && format.getSupportedVideoCodecs().includes((await vts[0].getCodec())!);
    for (const vt of vts.slice(1)) {
      const c = await vt.getDecoderConfig();
      if (!c || !c0 || c.codec !== c0.codec || c.codedWidth !== c0.codedWidth || c.codedHeight !== c0.codedHeight || !(await sameBytes(c.description, c0.description))
        || (await vt.getRotation()) !== (await vts[0].getRotation())) { canCopy = false; break; }
    }
    const withAudio = ats.filter(Boolean).length;
    if (canCopy && withAudio && withAudio !== ats.length) canCopy = false;
    if (canCopy && withAudio) {
      const a0 = await ats[0]!.getDecoderConfig();
      canCopy = !!a0 && format.getSupportedAudioCodecs().includes((await ats[0]!.getCodec())!);
      for (const at of ats.slice(1)) {
        const c = await at!.getDecoderConfig();
        if (!c || !a0 || c.codec !== a0.codec || c.sampleRate !== a0.sampleRate || c.numberOfChannels !== a0.numberOfChannels || !(await sameBytes(c.description, a0.description))) { canCopy = false; break; }
      }
    }
  }

  const output = new Output({ format, target: new BufferTarget() });
  used.video = 0; used.audio = 0;
  let width = 0;
  let height = 0;
  if (canCopy) {
    const vsrc = new EncodedVideoPacketSource((await vts[0].getCodec())!);
    output.addVideoTrack(vsrc, { rotation: await vts[0].getRotation() });
    const asrc = ats[0] ? new EncodedAudioPacketSource((await ats[0].getCodec())!) : null;
    if (asrc) output.addAudioTrack(asrc);
    await output.start();
    const vcfg = await vts[0].getDecoderConfig();
    const acfg = ats[0] ? await ats[0].getDecoderConfig() : null;
    let offset = 0;
    let firstV = true;
    let firstA = true;
    for (let i = 0; i < inputs.length; i++) {
      const t0 = await inputs[i].getFirstTimestamp();
      let end = 0;
      const streams: { track: InputTrack; kind: 'v' | 'a' }[] = [{ track: vts[i], kind: 'v' }];
      if (ats[i]) streams.push({ track: ats[i]!, kind: 'a' });
      for await (const { kind: k, packet } of interleaved(streams)) {
        const ts = Math.max(0, packet.timestamp - t0) + offset;
        end = Math.max(end, ts + packet.duration);
        const p = packet.clone({ timestamp: ts });
        if (k === 'v') { await vsrc.add(p, firstV ? { decoderConfig: vcfg! } : undefined); firstV = false; }
        else { await asrc!.add(p, firstA ? { decoderConfig: acfg! } : undefined); firstA = false; }
        progress(Math.min(0.99, (ts) / total), `Joining clip ${i + 1} of ${inputs.length}`);
      }
      offset = Math.max(end, offset + infos[i].duration);
    }
    vsrc.close();
    asrc?.close();
    await output.finalize();
    width = infos[0].width;
    height = infos[0].height;
  } else {
    const big = infos.reduce((m, i) => (i.width * i.height > m.width * m.height ? i : m));
    width = even(job.width || big.width);
    height = even(job.height || big.height);
    const vsrc = new VideoSampleSource({ codec: job.videoCodec, quality: new Quality(job.quality), sizeChangeBehavior: 'contain' });
    output.addVideoTrack(vsrc);
    const anyAudio = ats.some(Boolean) && job.audioCodec;
    const sr = 48000;
    const asrc = anyAudio ? new AudioSampleSource({ codec: job.audioCodec as AudioCodec, quality: new Quality({ bitrate: 128_000 }) }) : null;
    if (asrc) output.addAudioTrack(asrc);
    await output.start();
    let offset = 0;
    let audioFrames = 0;
    const writeSilence = async (untilSec: number) => {
      while (asrc && audioFrames < Math.round(untilSec * sr)) {
        const n = Math.min(sr, Math.round(untilSec * sr) - audioFrames);
        const s = planarSample([new Float32Array(n), new Float32Array(n)], sr, audioFrames / sr)!;
        await asrc.add(s);
        s.close();
        audioFrames += n;
      }
    };
    for (let i = 0; i < inputs.length; i++) {
      const t0 = await inputs[i].getFirstTimestamp();
      const sink = new CanvasSink(vts[i], { width, height, fit: 'contain', poolSize: 3 });
      let vEnd = 0;
      const videoPump = async () => {
        for await (const wc of sink.canvases()) {
          const ts = Math.max(0, wc.timestamp - t0) + offset;
          const s = new VideoSample(wc.canvas as OffscreenCanvas, { timestamp: ts, duration: wc.duration });
          await vsrc.add(s);
          s.close();
          vEnd = Math.max(vEnd, ts + wc.duration);
          progress(Math.min(0.99, ts / total), `Encoding clip ${i + 1} of ${inputs.length}`);
        }
      };
      const audioPump = async () => {
        if (!asrc) return;
        const at = ats[i];
        await writeSilence(offset);
        if (!at) return;
        const res = new LinearResampler(2, (await at.getSampleRate()) / sr);
        for await (const s of new AudioSampleSink(at).samples()) {
          const planar = res.push(remix(audioPlanar(s), 2));
          s.close();
          const out = planarSample(planar, sr, audioFrames / sr);
          if (out) { await asrc.add(out); out.close(); audioFrames += planar[0].length; }
        }
      };
      await Promise.all([videoPump(), audioPump()]);
      offset = Math.max(vEnd, offset + infos[i].duration);
    }
    await writeSilence(offset);
    vsrc.close();
    asrc?.close();
    await output.finalize();
    if (infos.some((i) => i.width !== width || i.height !== height)) notes.push(`Clips of different sizes were fitted into ${width}x${height}, with bars where the shapes differ.`);
  }
  const mime = MIME[kind];
  const blob = new Blob([(output.target as BufferTarget).buffer!], { type: mime });
  const name = `${job.name}.${kind}`;
  const outFile = new File([blob], name, { type: mime });
  const info = await probe(await openInput(outFile), outFile);
  return {
    files: [{ blob, name, mime }], info, input: infos[0], video: canCopy ? 'copied' : 're-encoded', audio: info.acodec ? (canCopy ? 'copied' : 're-encoded') : 'none', notes,
    extra: { clips: job.files.length, inputBytes: job.files.reduce((n, f) => n + f.size, 0), inputSeconds: total },
  };
}

/* ---------------------------------------------------------- gif2video */

async function gif2video(job: GifToVideoJob, progress: Progress): Promise<JobResult> {
  let parsed;
  try { parsed = parseGif(new Uint8Array(await job.file.arrayBuffer())); } catch { throw new UserError(`${job.file.name} could not be read as an animated GIF. It may be damaged or not a GIF.`); }
  const W = even(parsed.width + (parsed.width % 2));
  const H = even(parsed.height + (parsed.height % 2));
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext('2d')!;
  const frameCanvas = new OffscreenCanvas(parsed.width, parsed.height);
  const fctx = frameCanvas.getContext('2d')!;
  const output = new Output({ format: formatFor(job.out), target: new BufferTarget() });
  const vsrc = new VideoSampleSource({ codec: job.videoCodec, quality: new Quality(job.quality) });
  output.addVideoTrack(vsrc);
  await output.start();
  const per = gifDurationMs(parsed) / 1000;
  const total = per * job.repeat;
  let t = 0;
  for (let r = 0; r < job.repeat; r++) {
    for (const fr of composeFrames(parsed)) {
      fctx.putImageData(new ImageData(new Uint8ClampedArray(fr.rgba), parsed.width, parsed.height), 0, 0);
      ctx.fillStyle = job.background;
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(frameCanvas, 0, 0, W, H);
      const s = new VideoSample(canvas, { timestamp: t, duration: fr.delayMs / 1000 });
      await vsrc.add(s);
      s.close();
      t += fr.delayMs / 1000;
      progress(Math.min(0.99, t / total), `Frame ${fr.index + 1} of ${parsed.frames.length}${job.repeat > 1 ? `, pass ${r + 1} of ${job.repeat}` : ''}`);
    }
  }
  vsrc.close();
  await output.finalize();
  const mime = MIME[job.out];
  const blob = new Blob([(output.target as BufferTarget).buffer!], { type: mime });
  const name = `${stem(job.file.name)}.${job.out}`;
  const outFile = new File([blob], name, { type: mime });
  const info = await probe(await openInput(outFile), outFile);
  return {
    files: [{ blob, name, mime }], info, input: null, video: 're-encoded', audio: 'none', notes: [],
    extra: { frames: parsed.frames.length, loop: loopText(parsed.loopCount), gifWidth: parsed.width, gifHeight: parsed.height, gifSeconds: per },
  };
}

/* ---------------------------------------------------------------- misc */

async function pcm16k(job: PcmJob, progress: Progress): Promise<PcmResult> {
  const input = await openInput(job.file);
  const at = await input.getPrimaryAudioTrack();
  if (!at) throw new UserError(`${job.file.name} has no sound track, so there is nothing to caption.`);
  if (!(await at.canDecode())) throw new UserError(`The sound in ${job.file.name} uses ${codecLabel(await at.getCodec())}, which this browser can't decode.`);
  const duration = await at.computeDuration();
  const res = new LinearResampler(1, (await at.getSampleRate()) / 16000);
  const chunks: Float32Array[] = [];
  let n = 0;
  for await (const s of new AudioSampleSink(at).samples()) {
    const mono = res.push(remix(audioPlanar(s), 1))[0];
    progress(Math.min(1, (s.timestamp + s.duration) / (duration || 1)), 'Reading the sound');
    s.close();
    chunks.push(mono);
    n += mono.length;
  }
  const pcm = new Float32Array(n);
  let o = 0;
  for (const c of chunks) { pcm.set(c, o); o += c.length; }
  return { pcm, duration };
}

async function remux(job: RemuxJob): Promise<JobResult> {
  // Recordings from MediaRecorder lack a duration and seek index; copying them into a fresh WebM adds both.
  const mime = job.file.type || 'video/webm';
  const isMp4 = /mp4/.test(mime);
  try {
    const input = await openInput(job.file);
    const output = new Output({ format: formatFor(isMp4 ? 'mp4' : 'webm'), target: new BufferTarget() });
    const conv = await Conversion.init({ input, output, showWarnings: false });
    if (!conv.isValid) throw new Error('invalid');
    await conv.execute();
    const blob = new Blob([(output.target as BufferTarget).buffer!], { type: isMp4 ? 'video/mp4' : 'video/webm' });
    const f = new File([blob], job.name, { type: blob.type });
    const info = await probe(await openInput(f), f);
    return { files: [{ blob, name: job.name, mime: blob.type }], info, input: null, video: 'copied', audio: info.acodec ? 'copied' : 'none', notes: [] };
  } catch {
    return { files: [{ blob: job.file, name: job.name, mime }], info: null, input: null, video: 'copied', audio: 'none', notes: ['Saved as recorded.'] };
  }
}

async function webpSupport(): Promise<boolean> {
  try {
    const b = await new OffscreenCanvas(2, 2).convertToBlob({ type: 'image/webp' });
    return b.type === 'image/webp';
  } catch { return false; }
}

expose<MediaJob, unknown>(async (job, progress) => {
  try {
    switch (job.kind) {
      case 'convert': return await convert(job, progress);
      case 'probe': {
        const input = await openInput(job.file);
        return await probe(input, job.file, (job as ProbeJob).deep);
      }
      case 'frames': return await frames(job, progress);
      case 'gif': return await gif(job, progress);
      case 'merge': return await merge(job, progress);
      case 'gif2video': return await gif2video(job, progress);
      case 'pcm16k': return await pcm16k(job, progress);
      case 'remux': return await remux(job);
      case 'webp-support': return await webpSupport();
    }
  } catch (e) {
    if (e instanceof UserError) throw e;
    const msg = e instanceof Error ? e.message : String(e);
    const file = 'file' in job ? (job as { file: File }).file.name : 'the video';
    if (/memory|allocation|RangeError/i.test(msg)) throw new Error(`Ran out of memory while working on ${file}. Try a shorter clip or a smaller size.`);
    throw new Error(`Something went wrong while working on ${file}: ${msg}`);
  }
}, (out) => {
  const r = out as { pcm?: Float32Array };
  return r && r.pcm instanceof Float32Array ? [r.pcm.buffer as ArrayBuffer] : [];
});
