/** Ordering helpers and length maths for merge-audio. */

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const out = [...list];
  if (from < 0 || from >= out.length || to < 0 || to >= out.length) return out;
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x);
  return out;
}

/** Length of the joined result: clips plus gaps, minus crossfade overlaps (each limited to half the shorter clip). */
export function mergedLength(durations: number[], gap: number, crossfade: number): number {
  let total = 0;
  durations.forEach((d, i) => {
    total += d;
    if (i > 0) {
      const ov = Math.min(crossfade, durations[i - 1] / 2, d / 2);
      total += crossfade > 0 ? -ov : gap;
    }
  });
  return total;
}
