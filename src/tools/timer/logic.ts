/** Countdown maths. Time is always derived from timestamps, never from counting ticks. */

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Format time left for a countdown. Rounds up to the next whole second, so a timer started
 * at 5:00 shows 05:00 for its first second and 00:00 only when it is truly done.
 * 65000 -> "01:05", 3600000 -> "1:00:00", 0 -> "00:00".
 */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000 - 1e-9));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Milliseconds left until `endAt`, never negative. */
export function remainingMs(endAt: number, now: number): number {
  return Math.max(0, endAt - now);
}

/** Hours, minutes and seconds fields to milliseconds. Returns an error sentence for bad input. */
export function durationFromParts(h: string | number, m: string | number, s: string | number): { ms: number } | { error: string } {
  const parts = [h, m, s].map((v) => (String(v).trim() === '' ? 0 : Number(v)));
  if (parts.some((n) => !Number.isFinite(n) || n < 0 || !Number.isInteger(n))) return { error: 'Use whole numbers for hours, minutes and seconds.' };
  const ms = ((parts[0] * 60 + parts[1]) * 60 + parts[2]) * 1000;
  if (ms <= 0) return { error: 'Set a time longer than zero.' };
  if (ms > 100 * 3600 * 1000) return { error: 'The longest timer is 100 hours.' };
  return { ms };
}

/** Split milliseconds back into whole hours, minutes and seconds (for filling the fields). */
export function partsFromMs(ms: number): { h: number; m: number; s: number } {
  const total = Math.round(ms / 1000);
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

/** Readable length for buttons and announcements: 90000 -> "1 min 30 s", 3600000 -> "1 h". */
export function describeLength(ms: number): string {
  const { h, m, s } = partsFromMs(ms);
  return [h ? `${h} h` : '', m ? `${m} min` : '', s ? `${s} s` : ''].filter(Boolean).join(' ') || '0 s';
}
