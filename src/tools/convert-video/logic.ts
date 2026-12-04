/**
 * Pure helpers shared by the video tools (no DOM, no mediabunny). Unit tested in logic.test.ts.
 * Times are in seconds, sizes in bytes, bitrates in bits per second.
 */

/* ---------------------------------------------------------------- time */

/**
 * Parse a time typed by a person: "90", "90.5", "1:30", "1:02:03.250", "00:01:02,500" (SRT style), "2.5s".
 * Returns null when the text is not a time.
 */
export function parseTime(text: string): number | null {
  const s = text.trim().replace(',', '.').replace(/s$/i, '').trim();
  if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(s);
  if (!m) return null;
  const h = m[1] ? Number(m[1]) : 0;
  const min = Number(m[2]);
  const sec = Number(m[3]);
  if (sec >= 60 || (m[1] !== undefined && min >= 60)) return null;
  return h * 3600 + min * 60 + sec;
}

/** 62.5 -> "1:02.500"; 3723 -> "1:02:03.000". Always shows milliseconds. */
export function formatTimecode(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const totalMs = Math.round(sec * 1000);
  const h = Math.floor(totalMs / 3_600_000);
  const m = Math.floor((totalMs % 3_600_000) / 60_000);
  const s = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

/** Snap a time to the nearest frame boundary for a frame rate. */
export function snapToFrame(t: number, fps: number): number {
  if (!fps || !Number.isFinite(fps)) return t;
  return Math.round(t * fps) / fps;
}

/* ------------------------------------------------------------ segments */

export type Segment = [start: number, end: number];

/** Clamp to [0, duration], sort, merge overlaps and drop pieces shorter than `minLen`. */
export function normalizeSegments(segs: Segment[], duration: number, minLen = 0.001): Segment[] {
  const clean = segs
    .map(([a, b]) => [Math.max(0, Math.min(a, b)), Math.min(duration, Math.max(a, b))] as Segment)
    .filter(([a, b]) => b - a >= minLen)
    .sort((x, y) => x[0] - y[0]);
  const out: Segment[] = [];
  for (const s of clean) {
    const last = out[out.length - 1];
    if (last && s[0] <= last[1] + 1e-9) last[1] = Math.max(last[1], s[1]);
    else out.push([s[0], s[1]]);
  }
  return out;
}

/** The parts of [0, duration] not covered by `segs` (for "remove these parts"). */
export function invertSegments(segs: Segment[], duration: number, minLen = 0.001): Segment[] {
  const norm = normalizeSegments(segs, duration, 0);
  const out: Segment[] = [];
  let t = 0;
  for (const [a, b] of norm) {
    if (a - t >= minLen) out.push([t, a]);
    t = Math.max(t, b);
  }
  if (duration - t >= minLen) out.push([t, duration]);
  return out;
}

export const totalLength = (segs: Segment[]) => segs.reduce((n, [a, b]) => n + (b - a), 0);

/**
 * Map an input time to the output timeline when only `keep` segments are kept (joined end to end).
 * Returns null for times that fall in a removed part.
 */
export function mapKeptTime(keep: Segment[], t: number): number | null {
  let offset = 0;
  for (const [a, b] of keep) {
    if (t < a - 1e-9) return null;
    if (t < b - 1e-9) return offset + (t - a);
    offset += b - a;
  }
  return null;
}

/** The pieces of [t0, t1) that fall inside the kept segments, as input-time ranges. */
export function overlapWithKept(keep: Segment[], t0: number, t1: number): Segment[] {
  const out: Segment[] = [];
  for (const [a, b] of keep) {
    const s = Math.max(a, t0);
    const e = Math.min(b, t1);
    if (e > s) out.push([s, e]);
  }
  return out;
}

/* ------------------------------------------------------- size and rate */

export interface TargetPlan {
  /** Video bitrate to ask the encoder for. */
  videoBitrate: number;
  /** True when the target leaves less than a usable video bitrate. */
  tooSmall: boolean;
  /** Smallest target that gives the minimum video bitrate. */
  minBytes: number;
}

/**
 * Video bitrate that makes a file of `targetBytes` for `duration` seconds, after audio and a little container
 * overhead (2%) and a safety margin (4%) because encoders overshoot. `minVideoBitrate` is the floor below which
 * the picture falls apart.
 */
export function bitrateForTargetSize(targetBytes: number, duration: number, audioBitrate: number, minVideoBitrate = 120_000): TargetPlan {
  if (duration <= 0) return { videoBitrate: minVideoBitrate, tooSmall: true, minBytes: 0 };
  const usableBits = targetBytes * 8 * 0.98 * 0.96;
  const videoBitrate = Math.floor(usableBits / duration - audioBitrate);
  const minBytes = Math.ceil(((minVideoBitrate + audioBitrate) * duration) / 8 / (0.98 * 0.96));
  return { videoBitrate: Math.max(videoBitrate, minVideoBitrate), tooSmall: videoBitrate < minVideoBitrate, minBytes };
}

/** Expected file size in bytes for a bitrate (video plus audio) over a duration. */
export const estimateBytes = (videoBitrate: number, audioBitrate: number, duration: number) =>
  Math.round(((videoBitrate + audioBitrate) * duration) / 8 * 1.02);

/**
 * A rough bitrate for a quality level, from bits per pixel per frame. These are planning numbers for estimates
 * shown as "about", not promises: real encoders vary with the picture.
 */
export function bitrateForQuality(width: number, height: number, fps: number, level: 'high' | 'medium' | 'low' | 'very-low', codec: 'avc' | 'vp9' | 'av1' | 'hevc' | 'vp8' = 'avc'): number {
  const bpp = { high: 0.1, medium: 0.065, low: 0.04, 'very-low': 0.025 }[level];
  const eff = { avc: 1, vp8: 1.1, vp9: 0.7, hevc: 0.65, av1: 0.55 }[codec];
  return Math.round(width * height * Math.min(fps || 30, 60) * bpp * eff);
}

/**
 * The largest standard height (short side) that still looks acceptable at this bitrate, for a target-size job.
 * Uses roughly 0.04 bits per pixel per frame as the floor for H.264.
 */
export function suggestShortSide(bitrate: number, aspect: number, fps: number): number {
  const ladder = [2160, 1440, 1080, 720, 540, 480, 360, 240];
  for (const p of ladder) {
    const long = p * Math.max(aspect, 1 / aspect);
    if (bitrate / (p * long * Math.min(fps || 30, 60)) >= 0.04) return p;
  }
  return 240;
}

/* ------------------------------------------------------------ geometry */

/** Round to the nearest even integer (H.264 and most encoders need even sizes), at least 2. */
export const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/**
 * Scale so the short side is `shortSide` pixels, keeping the aspect ratio, never upscaling.
 * "1080p" means 1920x1080 for landscape and 1080x1920 for portrait.
 */
export function scaleToShortSide(width: number, height: number, shortSide: number): { width: number; height: number } {
  const short = Math.min(width, height);
  if (shortSide >= short) return { width: even(width), height: even(height) };
  const k = shortSide / short;
  return { width: even(width * k), height: even(height * k) };
}

/** Scale to a given width keeping the aspect ratio (even numbers). */
export const scaleToWidth = (width: number, height: number, w: number) => ({ width: even(w), height: even((height * w) / width) });

export interface Rect { left: number; top: number; width: number; height: number }

/** The largest centred rectangle with aspect ratio `ratio` (width / height) inside a frame. */
export function centeredAspectRect(frameW: number, frameH: number, ratio: number): Rect {
  let w = frameW;
  let h = w / ratio;
  if (h > frameH) { h = frameH; w = h * ratio; }
  w = Math.min(frameW, even(w) > frameW ? Math.floor(w / 2) * 2 : even(w));
  h = Math.min(frameH, even(h) > frameH ? Math.floor(h / 2) * 2 : even(h));
  return { left: Math.round((frameW - w) / 2), top: Math.round((frameH - h) / 2), width: w, height: h };
}

/** Keep a crop rectangle inside the frame with even width and height, at least `min` pixels. */
export function clampRect(r: Rect, frameW: number, frameH: number, min = 16): Rect {
  let width = Math.max(min, Math.min(frameW, Math.round(r.width)));
  let height = Math.max(min, Math.min(frameH, Math.round(r.height)));
  width = width % 2 ? width - 1 : width;
  height = height % 2 ? height - 1 : height;
  const left = Math.max(0, Math.min(frameW - width, Math.round(r.left)));
  const top = Math.max(0, Math.min(frameH - height, Math.round(r.top)));
  return { left, top, width, height };
}

/**
 * Resize a rectangle to a fixed aspect ratio around its centre, then fit it in the frame.
 * Used when an aspect preset is picked while a crop box already exists.
 */
export function fitRectToAspect(r: Rect, ratio: number, frameW: number, frameH: number): Rect {
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  let w = r.width;
  let h = w / ratio;
  if (h > r.height) { h = r.height; w = h * ratio; }
  const max = centeredAspectRect(frameW, frameH, ratio);
  if (w > max.width) { w = max.width; h = max.height; }
  return clampRect({ left: cx - w / 2, top: cy - h / 2, width: w, height: h }, frameW, frameH);
}

/* --------------------------------------------------------------- misc */

/** Seconds left, from elapsed milliseconds and progress (0 to 1). Null while too early to tell. */
export function etaSeconds(elapsedMs: number, p: number): number | null {
  if (p <= 0.02 || elapsedMs < 800 || p >= 1) return null;
  return Math.max(0, (elapsedMs / p) * (1 - p) / 1000);
}

/** "about 12 s left", "about 2 min left", "less than a second left". */
export function formatEta(sec: number | null): string {
  if (sec === null) return '';
  if (sec < 1) return 'less than a second left';
  if (sec < 60) return `about ${Math.ceil(sec)} s left`;
  const m = Math.round(sec / 60);
  if (m < 60) return `about ${m} min left`;
  const h = Math.floor(m / 60);
  return `about ${h} h ${m - h * 60} min left`;
}

const CODEC_LABELS: Record<string, string> = {
  avc: 'H.264', hevc: 'HEVC (H.265)', vp8: 'VP8', vp9: 'VP9', av1: 'AV1', prores: 'ProRes',
  aac: 'AAC', opus: 'Opus', mp3: 'MP3', vorbis: 'Vorbis', flac: 'FLAC', ac3: 'AC-3', eac3: 'E-AC-3', dts: 'DTS', truehd: 'TrueHD',
  'pcm-s16': 'PCM 16-bit', 'pcm-s24': 'PCM 24-bit', 'pcm-s32': 'PCM 32-bit', 'pcm-f32': 'PCM float', 'pcm-u8': 'PCM 8-bit',
  ulaw: 'mu-law', alaw: 'A-law', webvtt: 'WebVTT',
};

/** Human name for a mediabunny codec id: "avc" -> "H.264". */
export const codecLabel = (c: string | null | undefined) => (c ? CODEC_LABELS[c] || c.toUpperCase() : 'unknown');

/** "1920x1080" */
export const dims = (w?: number, h?: number) => (w && h ? `${w}x${h}` : 'none');

/** Frame times for a range at a frame rate: start, start + 1/fps, ... (strictly before end). */
export function frameTimes(start: number, end: number, fps: number, max = 100_000): number[] {
  const out: number[] = [];
  const n = Math.min(max, Math.max(1, Math.floor((end - start) * fps + 1e-6)));
  for (let i = 0; i < n; i++) out.push(start + i / fps);
  return out;
}

/** Times every `step` seconds from 0 up to the duration, at most `max` of them. */
export function everyNSeconds(duration: number, step: number, max = 500): number[] {
  if (!(step > 0) || !(duration > 0)) return [0];
  const out: number[] = [];
  for (let t = 0; t < duration - 1e-6 && out.length < max; t = Math.round((t + step) * 1000) / 1000) out.push(t);
  return out;
}

/** Make a safe file name stem from free text. */
export const safeStem = (s: string) => s.replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'video';
