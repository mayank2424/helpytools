/** Pomodoro schedule: focus sessions alternate with breaks, with a long break after every few sessions. */

export interface PomoSettings {
  /** Minutes of focus. */
  work: number;
  /** Minutes of a short break. */
  short: number;
  /** Minutes of a long break. */
  long: number;
  /** Focus sessions before a long break. */
  every: number;
}

export type PhaseKind = 'work' | 'short' | 'long';

export interface Phase {
  /** Position in the endless sequence, from 0. */
  index: number;
  kind: PhaseKind;
  /** Which focus session this is, or which one this break follows (1-based). */
  session: number;
  /** Session number within the current set (1 to `every`). */
  inSet: number;
  ms: number;
}

export const DEFAULTS: PomoSettings = { work: 25, short: 5, long: 15, every: 4 };

export const LABELS: Record<PhaseKind, string> = { work: 'Focus', short: 'Short break', long: 'Long break' };

/** The phase at a position in the sequence: work, break, work, break, ... */
export function phaseAt(index: number, s: PomoSettings): Phase {
  const session = Math.floor(index / 2) + 1;
  const inSet = ((session - 1) % s.every) + 1;
  if (index % 2 === 0) return { index, kind: 'work', session, inSet, ms: s.work * 60_000 };
  const kind: PhaseKind = session % s.every === 0 ? 'long' : 'short';
  return { index, kind, session, inSet, ms: (kind === 'long' ? s.long : s.short) * 60_000 };
}

/** The first `count` phases, for showing what comes next. */
export function schedule(s: PomoSettings, count: number, from = 0): Phase[] {
  return Array.from({ length: count }, (_, i) => phaseAt(from + i, s));
}

/** Check settings; returns an error sentence or null. */
export function validate(s: PomoSettings): string | null {
  const ok = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max;
  if (!ok(s.work, 180)) return 'Focus length must be a whole number of minutes from 1 to 180.';
  if (!ok(s.short, 60)) return 'Short break must be a whole number of minutes from 1 to 60.';
  if (!ok(s.long, 120)) return 'Long break must be a whole number of minutes from 1 to 120.';
  if (!ok(s.every, 12)) return 'Sessions before a long break must be from 1 to 12.';
  return null;
}

/** Total minutes for one full set (every focus session plus its breaks, ending with the long break). */
export function setMinutes(s: PomoSettings): number {
  return s.every * s.work + (s.every - 1) * s.short + s.long;
}
