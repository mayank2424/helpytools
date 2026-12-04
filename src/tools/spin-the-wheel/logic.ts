/**
 * Wheel geometry. The pointer sits at the top. Segment i covers the clockwise arc from
 * i * (2pi / n) to (i + 1) * (2pi / n), measured from the top of the wheel. A rotation r (radians,
 * clockwise) moves the wheel, so the wheel angle under the pointer is (-r) mod 2pi.
 */

const TAU = Math.PI * 2;

export const mod = (a: number, m: number) => ((a % m) + m) % m;

/** Which segment is under the pointer after rotating by `rotation` radians. */
export function segmentAt(rotation: number, n: number): number {
  if (n < 1) return -1;
  const local = mod(-rotation, TAU);
  return Math.min(n - 1, Math.floor((local / TAU) * n + 1e-9));
}

/**
 * The rotation to stop at so `winner` ends under the pointer: at least `turns` full turns past
 * `current`, landing at `offset` (0 to 1, 0.5 is the middle) across the winner's segment.
 */
export function targetRotation(current: number, winner: number, n: number, turns: number, offset = 0.5): number {
  const seg = TAU / n;
  const local = (winner + offset) * seg;
  const want = mod(-local, TAU);
  const delta = mod(want - current, TAU);
  return current + turns * TAU + delta;
}

/** Ease out cubic: fast start, gentle stop. */
export const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** Trim a label so it fits a segment: keeps whole text up to `max` characters, then adds an ellipsis. */
export function fitLabel(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}
