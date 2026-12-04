/** Output size and wording for joining clips. Pure, unit tested. */
import { even } from '../convert-video/logic';

export interface ClipSize { w: number; h: number }
export type SizeChoice = 'largest' | 'first' | '1080' | '720';

/** The largest clip by pixel count (the first one wins a tie), as the media worker picks it. */
export function largest(sizes: ClipSize[]): ClipSize {
  return sizes.reduce((m, s) => (s.w * s.h > m.w * m.h ? s : m), sizes[0]);
}

/**
 * Output frame for a size choice. 'largest' matches the worker's own choice; 'first' uses the first clip's size;
 * '1080' and '720' scale the first clip's shape so its short side is that many pixels. Always even numbers.
 */
export function plannedSize(sizes: ClipSize[], choice: SizeChoice): ClipSize {
  if (!sizes.length) return { w: 0, h: 0 };
  if (choice === 'largest') { const l = largest(sizes); return { w: even(l.w), h: even(l.h) }; }
  const f = sizes[0];
  if (choice === 'first') return { w: even(f.w), h: even(f.h) };
  const short = choice === '1080' ? 1080 : 720;
  const s = short / Math.min(f.w, f.h);
  return { w: even(f.w * s), h: even(f.h * s) };
}

/** True when every clip has the same width and height. */
export const allSameSize = (sizes: ClipSize[]) => sizes.every((s) => s.w === sizes[0].w && s.h === sizes[0].h);

/** How a clip fits into the output frame: as is, scaled, or scaled with bars (never cropped or stretched). */
export function fitFor(clip: ClipSize, out: ClipSize): 'as is' | 'scaled' | 'bars left and right' | 'bars top and bottom' {
  if (clip.w === out.w && clip.h === out.h) return 'as is';
  const rc = clip.w / clip.h;
  const ro = out.w / out.h;
  if (Math.abs(rc - ro) / ro < 0.005) return 'scaled';
  return rc < ro ? 'bars left and right' : 'bars top and bottom';
}

/** One sentence on how mismatched clips are fitted, or '' when they all match the output. */
export function fitSummary(sizes: ClipSize[], out: ClipSize): string {
  const odd = sizes.filter((s) => fitFor(s, out) !== 'as is');
  if (!odd.length) return '';
  const bars = sizes.some((s) => /bars/.test(fitFor(s, out)));
  return `Clips are fitted into ${out.w}x${out.h}: each is scaled to fit whole, keeping its shape${bars ? ', with bars where the shape differs' : ''}. Nothing is cropped or stretched.`;
}
