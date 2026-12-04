/** Compression settings maths. Pure. */
import { formatBytes, plural } from '../../kit/format';

/** PNG "quality" is a colour budget: 100 keeps every colour (lossless only), lower values allow fewer colours. */
export function pngColors(quality: number): number | undefined {
  if (quality >= 100) return undefined;
  return Math.max(8, Math.min(256, Math.round((quality / 100) * 256)));
}

export interface Saving { before: number; after: number; kept: boolean }

/** "Saved 1.2 MB (54%) across 3 images. 1 kept as it was, because compressing made it larger." */
export function savingsSummary(rows: Saving[]): string {
  const before = rows.reduce((s, r) => s + r.before, 0);
  const after = rows.reduce((s, r) => s + r.after, 0);
  const kept = rows.filter((r) => r.kept).length;
  const saved = before - after;
  const head = saved > 0
    ? `Saved ${formatBytes(saved)} (${Math.round((saved / before) * 100)}%) across ${plural(rows.length, 'image')}.`
    : `No savings across ${plural(rows.length, 'image')}.`;
  const tail = kept ? ` ${kept === rows.length ? (kept === 1 ? 'It was' : 'All were') : `${kept} ${kept === 1 ? 'was' : 'were'}`} kept as ${kept === 1 ? 'it was' : 'they were'}, because compressing made ${kept === 1 ? 'it' : 'them'} larger.` : '';
  return head + tail;
}

export const MAX_SIDES = [0, 3840, 2560, 1920, 1600, 1280, 1024, 800];
