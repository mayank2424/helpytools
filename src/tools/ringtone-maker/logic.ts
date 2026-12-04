/** Ringtone limits. iPhone ringtones longer than 40 seconds are not listed as ringtones. */
export const MAX_RINGTONE_SECONDS = 40;

/** Clamp a chosen clip to the ringtone limit, keeping its start. */
export function clampClip(start: number, end: number, duration: number, max = MAX_RINGTONE_SECONDS): { start: number; end: number } {
  const s = Math.max(0, Math.min(start, duration));
  const e = Math.max(s, Math.min(end, duration, s + max));
  return { start: s, end: e };
}
