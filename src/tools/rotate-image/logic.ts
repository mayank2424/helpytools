/** Rotation state to worker operations and words. Pure. */
import type { Op } from '../convert-image/image.worker';

export interface Turn { quarter: number; flipH: boolean; flipV: boolean; angle: number }

export const normQuarter = (q: number) => ((q % 4) + 4) % 4;

/** Total clockwise rotation in degrees (quarter turns plus fine angle), in (-180, 180]. */
export function totalDegrees(t: Turn): number {
  let d = normQuarter(t.quarter) * 90 + t.angle;
  d = ((d % 360) + 360) % 360;
  return d > 180 ? d - 360 : d;
}

/** Flip first, then rotate, so what you see in the preview is what you get. */
export function turnOps(t: Turn, fill: string | null): Op[] {
  const ops: Op[] = [];
  if (t.flipH || t.flipV) ops.push({ t: 'flip', h: t.flipH, v: t.flipV });
  const d = totalDegrees(t);
  if (d !== 0) ops.push({ t: 'rotate', deg: d, fill });
  return ops;
}

export function describeTurn(t: Turn): string {
  const d = totalDegrees(t);
  const parts: string[] = [];
  if (d) parts.push(d === 180 ? 'Rotated 180°' : `Rotated ${Math.abs(d)}° ${d > 0 ? 'clockwise' : 'counterclockwise'}`);
  if (t.flipH) parts.push('flipped left to right');
  if (t.flipV) parts.push('flipped top to bottom');
  if (!parts.length) return 'Upright as stored (orientation applied)';
  const s = parts.join(', ');
  return s[0].toUpperCase() + s.slice(1);
}

/** EXIF orientation values in words. */
export const ORIENTATION_WORDS: Record<number, string> = {
  1: 'upright', 2: 'mirrored', 3: 'upside down', 4: 'mirrored upside down', 5: 'mirrored and turned', 6: 'turned 90° clockwise', 7: 'mirrored and turned', 8: 'turned 90° counterclockwise',
};
