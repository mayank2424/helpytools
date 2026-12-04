/** Screenshot framer layout and presets. Pure. */
export interface Rect { x: number; y: number; w: number; h: number }
export type Frame = 'none' | 'browser' | 'mac';

/** Soft gradients from the Ledger palette (light and dark tokens), top left to bottom right. */
export const GRADIENTS: { id: string; label: string; stops: [string, string] }[] = [
  { id: 'paper', label: 'Paper', stops: ['#F3EFE6', '#E2D8C3'] },
  { id: 'amber', label: 'Amber', stops: ['#F6E3C6', '#E9A23B'] },
  { id: 'sage', label: 'Sage', stops: ['#DCEBD9', '#8FD19B'] },
  { id: 'clay', label: 'Clay', stops: ['#F6DCD7', '#FF9B8E'] },
  { id: 'ink', label: 'Ink', stops: ['#4A463D', '#1B1A17'] },
  { id: 'night', label: 'Night', stops: ['#3A2A12', '#161512'] },
];

export const SIZES: { id: string; label: string; size: [number, number] | null }[] = [
  { id: 'auto', label: 'Fit the screenshot', size: null },
  { id: 'x', label: 'X post, 1200 × 675', size: [1200, 675] },
  { id: 'og', label: 'Link preview, 1200 × 630', size: [1200, 630] },
  { id: 'square', label: 'Square, 1080 × 1080', size: [1080, 1080] },
  { id: 'portrait', label: 'Portrait, 1080 × 1350', size: [1080, 1350] },
  { id: 'story', label: 'Story, 1080 × 1920', size: [1080, 1920] },
  { id: 'wide', label: 'Slide, 1920 × 1080', size: [1920, 1080] },
];

/** Title bar height for a window of width w (browser bars hold an address field, so they are taller). */
export function barHeight(frame: Frame, w: number): number {
  if (frame === 'none') return 0;
  return frame === 'browser' ? Math.round(Math.min(84, Math.max(30, w * 0.055))) : Math.round(Math.min(56, Math.max(22, w * 0.04)));
}

export interface Layout { width: number; height: number; window: Rect; bar: number; shot: Rect; scale: number }

/**
 * Where everything goes. `padPct` is the gap around the window as a percentage of the output's shorter side
 * (for "fit", of the window's shorter side). The screenshot keeps its aspect ratio and is never cropped.
 */
export function layout(sw: number, sh: number, frame: Frame, padPct: number, out: [number, number] | null): Layout {
  const bar0 = barHeight(frame, sw);
  if (!out) {
    const wh = sh + bar0;
    const pad = Math.round((padPct / 100) * Math.min(sw, wh));
    const win = { x: pad, y: pad, w: sw, h: wh };
    return { width: sw + pad * 2, height: wh + pad * 2, window: win, bar: bar0, shot: { x: pad, y: pad + bar0, w: sw, h: sh }, scale: 1 };
  }
  const [W, H] = out;
  const pad = Math.round((padPct / 100) * Math.min(W, H));
  const availW = Math.max(1, W - pad * 2), availH = Math.max(1, H - pad * 2);
  const ratio = bar0 / sw;
  const scale = Math.min(availW / sw, availH / (sh + ratio * sw));
  const ww = sw * scale, bar = Math.round(ratio * ww), wh = sh * scale + bar;
  const win = { x: (W - ww) / 2, y: (H - wh) / 2, w: ww, h: wh };
  return { width: W, height: H, window: win, bar, shot: { x: win.x, y: win.y + bar, w: ww, h: sh * scale }, scale };
}

/** Shadow settings for a window of this size. */
export function shadowFor(kind: 'none' | 'soft' | 'strong', win: Rect): { blur: number; y: number; alpha: number } | null {
  if (kind === 'none') return null;
  const m = Math.min(win.w, win.h);
  return kind === 'soft' ? { blur: Math.round(m * 0.06), y: Math.round(m * 0.025), alpha: 0.22 } : { blur: Math.round(m * 0.09), y: Math.round(m * 0.04), alpha: 0.42 };
}
