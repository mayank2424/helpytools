/** Transcript logic: Whisper windows, segment merging and text, SRT and VTT output. Pure, unit tested. */
import { stamp, toSrt, toVtt, type Cue } from '../burn-subtitles/logic';

export interface Segment { start: number; end: number; text: string }

/** Whisper reads 30 seconds of 16 kHz audio at a time. */
export const SAMPLE_RATE = 16000;
export const WINDOW_S = 30;

/** A raw chunk from the transformers.js speech pipeline: times are relative to the window. */
export interface RawChunk { text: string; timestamp: [number, number | null] }

const NOISE = /^[[(]\s*(blank[_ ]audio|silence|no speech|inaudible)\s*[\])]$/i;

/** Tidy one chunk of text: trim, collapse spaces, drop silence markers. */
export function cleanText(t: string): string {
  const s = t.replace(/\s+/g, ' ').trim();
  return NOISE.test(s) ? '' : s;
}

/**
 * Turn the chunks of one window into absolute segments and say where the next window starts.
 * Like Whisper's own long-form decoding: when the last segment is cut off (no end time), it is dropped and the
 * next window starts where it began, so no words are lost or repeated at the seam.
 */
export function acceptWindow(winStart: number, winLen: number, chunks: RawChunk[], isLast: boolean): { segments: Segment[]; next: number } {
  const list = chunks.filter((c) => cleanText(c.text));
  let next = winStart + winLen;
  let keep = list;
  const last = list[list.length - 1];
  if (!isLast && last && last.timestamp[1] === null && list.length > 1) {
    keep = list.slice(0, -1);
    const resume = last.timestamp[0];
    if (resume > 1) next = winStart + Math.min(winLen, resume);
  }
  const segments: Segment[] = [];
  for (const c of keep) {
    const s = Math.max(0, Math.min(winLen, c.timestamp[0]));
    let e = c.timestamp[1] === null ? winLen : Math.min(winLen, c.timestamp[1]);
    if (e <= s) e = Math.min(winLen, s + 0.5);
    segments.push({ start: round2(winStart + s), end: round2(winStart + Math.max(e, s + 0.01)), text: cleanText(c.text) });
  }
  return { segments, next: round2(next) };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** True when the loudest sample in the range is below about -46 dBFS, so Whisper is not asked to hear silence. */
export function isSilent(pcm: Float32Array, from = 0, to = pcm.length, threshold = 0.005): boolean {
  for (let i = from; i < to; i++) if (Math.abs(pcm[i]) > threshold) return false;
  return true;
}

/** Join segments into readable text: one paragraph per segment, or "[00:01:02] text" lines. */
export function toText(segments: Segment[], withTimes = false): string {
  if (!withTimes) return segments.map((s) => s.text).join('\n').trim() + (segments.length ? '\n' : '');
  return segments.map((s) => `[${clock(s.start)}] ${s.text}`).join('\n') + (segments.length ? '\n' : '');
}

/** 3723.4 -> "01:02:03". */
export function clock(sec: number): string {
  return stamp(Math.floor(sec), ',').slice(0, 8);
}

export const wordCount = (segments: Segment[]) => segments.reduce((n, s) => n + s.text.split(/\s+/).filter(Boolean).length, 0);

/**
 * Split a long segment into caption-sized pieces at word boundaries (at most `maxChars` each), sharing its time
 * in proportion to the number of characters.
 */
export function splitSegment(seg: Segment, maxChars = 84): Segment[] {
  const words = seg.text.split(/\s+/).filter(Boolean);
  if (seg.text.length <= maxChars || words.length < 2) return [{ ...seg }];
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length <= maxChars || !line) line = next;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  const total = lines.reduce((n, l) => n + l.length, 0);
  const dur = seg.end - seg.start;
  const out: Segment[] = [];
  let t = seg.start;
  lines.forEach((l, i) => {
    const end = i === lines.length - 1 ? seg.end : round2(t + (dur * l.length) / total);
    out.push({ start: round2(t), end, text: l });
    t = end;
  });
  return out;
}

/** Segments to caption cues: split long ones, never overlapping. */
export function segmentsToCues(segments: Segment[], maxChars = 84): Cue[] {
  const cues = segments.flatMap((s) => splitSegment(s, maxChars)).map((s) => ({ start: s.start, end: s.end, text: s.text }));
  cues.sort((a, b) => a.start - b.start);
  for (let i = 0; i < cues.length - 1; i++) if (cues[i].end > cues[i + 1].start) cues[i].end = cues[i + 1].start;
  return cues.filter((c) => c.end > c.start);
}

export { toSrt, toVtt };

/** Whisper languages offered in the picker (codes the model knows). */
export const LANGUAGES: { value: string; label: string }[] = [
  { value: 'auto', label: 'Detect automatically' },
  { value: 'en', label: 'English' }, { value: 'hi', label: 'Hindi' }, { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' }, { value: 'de', label: 'German' }, { value: 'it', label: 'Italian' },
  { value: 'pt', label: 'Portuguese' }, { value: 'nl', label: 'Dutch' }, { value: 'ru', label: 'Russian' },
  { value: 'uk', label: 'Ukrainian' }, { value: 'pl', label: 'Polish' }, { value: 'tr', label: 'Turkish' },
  { value: 'ar', label: 'Arabic' }, { value: 'bn', label: 'Bengali' }, { value: 'ur', label: 'Urdu' },
  { value: 'ta', label: 'Tamil' }, { value: 'te', label: 'Telugu' }, { value: 'mr', label: 'Marathi' },
  { value: 'zh', label: 'Chinese' }, { value: 'ja', label: 'Japanese' }, { value: 'ko', label: 'Korean' },
  { value: 'id', label: 'Indonesian' }, { value: 'vi', label: 'Vietnamese' }, { value: 'th', label: 'Thai' },
  { value: 'sv', label: 'Swedish' }, { value: 'el', label: 'Greek' }, { value: 'he', label: 'Hebrew' },
];
