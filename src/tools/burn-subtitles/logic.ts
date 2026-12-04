/** SubRip (.srt) and WebVTT (.vtt) parsing and writing. Pure, unit tested. */

export interface Cue { start: number; end: number; text: string }

const TIME = /(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/;

function toSec(m: RegExpExecArray): number {
  const h = m[1] ? Number(m[1]) : 0;
  return h * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000;
}

/** Remove simple markup: <i>, <b>, <font ...>, VTT voice tags <v Name>, and {\an8} style overrides. */
export function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, '').replace(/\{\\[^}]*\}/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
}

/**
 * Parse SRT or VTT text into cues sorted by start time. Text keeps line breaks, loses markup.
 * Throws a plain-language error when no cue can be found.
 */
export function parseSubtitles(input: string): Cue[] {
  const text = input.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const blocks = text.split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').filter((l, i, a) => !(i === a.length - 1 && l === ''));
    const idx = lines.findIndex((l) => l.includes('-->'));
    if (idx < 0) continue;
    const [a, b] = lines[idx].split('-->');
    const ma = TIME.exec(a);
    const mb = TIME.exec(b || '');
    if (!ma || !mb) continue;
    const start = toSec(ma);
    const end = toSec(mb);
    const body = stripTags(lines.slice(idx + 1).join('\n')).trim();
    if (!body || end <= start) continue;
    cues.push({ start, end, text: body });
  }
  if (!cues.length) throw new Error('No subtitles found. Expected an .srt or .vtt file with lines like 00:00:01,000 --> 00:00:03,000.');
  return cues.sort((x, y) => x.start - y.start);
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** 3723.5 -> "01:02:03,500" (SRT) or "01:02:03.500" (VTT). */
export function stamp(sec: number, sep: ',' | '.'): string {
  const ms = Math.max(0, Math.round(sec * 1000));
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor((ms % 3_600_000) / 60_000))}:${pad(Math.floor((ms % 60_000) / 1000))}${sep}${pad(ms % 1000, 3)}`;
}

export function toSrt(cues: Cue[]): string {
  return cues.map((c, i) => `${i + 1}\n${stamp(c.start, ',')} --> ${stamp(c.end, ',')}\n${c.text}\n`).join('\n');
}

export function toVtt(cues: Cue[]): string {
  return `WEBVTT\n\n${cues.map((c) => `${stamp(c.start, '.')} --> ${stamp(c.end, '.')}\n${c.text}\n`).join('\n')}`;
}

/** The cue showing at time t (the latest-starting one if several overlap), or null. */
export function cueAt(cues: Cue[], t: number): Cue | null {
  let hit: Cue | null = null;
  for (const c of cues) {
    if (c.start > t) break;
    if (t < c.end) hit = c;
  }
  return hit;
}

/**
 * Word-wrap text to fit `maxWidth` using a measuring function (canvas measureText in the app, char count in tests).
 * Keeps the cue's own line breaks.
 */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (measure(next) <= maxWidth || !line) line = next;
      else { out.push(line); line = w; }
    }
    if (line) out.push(line);
  }
  return out;
}

export interface SubStyle {
  /** Font size as a fraction of the video height. */
  size: number;
  position: 'bottom' | 'top';
  box: boolean;
  color: string;
}

export const SIZE_PRESETS = { small: 0.045, medium: 0.06, large: 0.08 } as const;

/** Font size in pixels for a frame height, never below 12 px. */
export const fontPx = (frameH: number, size: number) => Math.max(12, Math.round(frameH * size));

/**
 * Group recognised words or chunks into readable cues: at most `maxChars` characters and `maxDur` seconds each.
 */
export function chunksToCues(chunks: { text: string; start: number; end: number | null }[], maxChars = 84, maxDur = 6): Cue[] {
  const cues: Cue[] = [];
  for (const ch of chunks) {
    const text = ch.text.trim();
    if (!text) continue;
    const end = ch.end ?? ch.start + Math.min(maxDur, Math.max(1, text.length / 15));
    const last = cues[cues.length - 1];
    if (last && last.text.length + text.length + 1 <= maxChars && end - last.start <= maxDur && ch.start - last.end < 0.6) {
      last.text = `${last.text} ${text}`;
      last.end = end;
    } else cues.push({ start: ch.start, end: Math.max(end, ch.start + 0.3), text });
  }
  return cues;
}
