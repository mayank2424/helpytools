/** Caption editing helpers: time fields and checks. Pure, unit tested. */
import { stamp, type Cue } from '../burn-subtitles/logic';

/** Seconds to the editable form "00:01:02.500". */
export const showTime = (sec: number) => stamp(sec, '.');

/**
 * Read a time typed by a person: "00:01:02.500", "1:02.5", "62.5" or "1:02,5". Returns seconds, or null when it
 * is not a time.
 */
export function parseTime(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!/^(\d+:){0,2}\d+(\.\d+)?$/.test(t)) return null;
  const parts = t.split(':').map(Number);
  let sec = 0;
  for (const p of parts) sec = sec * 60 + p;
  return Number.isFinite(sec) ? Math.round(sec * 1000) / 1000 : null;
}

/** The first problem with a cue list as a plain sentence, or null when it is fine. */
export function cueProblem(cues: Cue[], duration?: number): string | null {
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    const n = i + 1;
    if (!c.text.trim()) return `Caption ${n} has no text. Type the words or remove it.`;
    if (c.end <= c.start) return `Caption ${n} ends before it starts. Check its times.`;
    if (duration && c.start >= duration) return `Caption ${n} starts after the video ends (${duration.toFixed(1)} s).`;
  }
  return null;
}

/** Copy of the cues sorted by start time, with text trimmed. */
export const tidyCues = (cues: Cue[]): Cue[] => cues.map((c) => ({ ...c, text: c.text.trim() })).sort((a, b) => a.start - b.start);
