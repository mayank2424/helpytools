/** Placing text or a watermark on images of any size. Pure. */
import type { TextItem, FontId, TextStyle } from '../image-editor/logic';

export type Spot = 'tl' | 't' | 'tr' | 'l' | 'c' | 'r' | 'bl' | 'b' | 'br';
export const SPOTS: { id: Spot; label: string }[] = [
  { id: 'tl', label: 'Top left' }, { id: 't', label: 'Top' }, { id: 'tr', label: 'Top right' },
  { id: 'l', label: 'Left' }, { id: 'c', label: 'Centre' }, { id: 'r', label: 'Right' },
  { id: 'bl', label: 'Bottom left' }, { id: 'b', label: 'Bottom' }, { id: 'br', label: 'Bottom right' },
];

export interface Stamp {
  text: string; font: FontId; bold: boolean; color: string; style: TextStyle; opacity: number;
  /** Text height as a percentage of the image's shorter side. */
  sizePct: number;
  /** A preset spot, or a dragged spot as fractions of the image (centre of the text). */
  spot: Spot | { fx: number; fy: number };
  /** Gap from the edge for preset spots, percentage of the shorter side. */
  marginPct: number;
  tiled: boolean; angle: number; gap: number;
}

export const DEFAULT_STAMP: Stamp = {
  text: '© Your name', font: 'sans', bold: true, color: '#FFFFFF', style: 'shadow', opacity: 0.85,
  sizePct: 6, spot: 'br', marginPct: 4, tiled: false, angle: -30, gap: 3,
};

export const textSize = (s: Pick<Stamp, 'sizePct'>, W: number, H: number) => Math.max(6, Math.round((s.sizePct / 100) * Math.min(W, H)));

/**
 * Centre of the text for an image W x H, given the text block size (bw x bh, without padding).
 * Preset spots keep the whole block inside the margin.
 */
export function spotCentre(spot: Stamp['spot'], W: number, H: number, bw: number, bh: number, marginPct: number): { x: number; y: number } {
  if (typeof spot !== 'string') return { x: spot.fx * W, y: spot.fy * H };
  const m = (marginPct / 100) * Math.min(W, H);
  const col = spot.endsWith('l') ? 0 : spot.endsWith('r') ? 2 : 1;
  const row = spot.startsWith('t') ? 0 : spot.startsWith('b') ? 2 : 1;
  const x = col === 0 ? m + bw / 2 : col === 2 ? W - m - bw / 2 : W / 2;
  const y = row === 0 ? m + bh / 2 : row === 2 ? H - m - bh / 2 : H / 2;
  return { x, y };
}

/** Line height used by the renderer (1.2 times the size). */
export const blockHeight = (lines: number, size: number) => size * 1.2 * Math.max(1, lines);

/** The editor text item for one image. `lineWidths` are measured at the final size. */
export function stampItem(s: Stamp, W: number, H: number, lineWidths: number[]): TextItem {
  const size = textSize(s, W, H);
  const bw = Math.max(0, ...lineWidths), bh = blockHeight(lineWidths.length, size);
  const pad = s.style === 'box' ? size * 0.35 : 0;
  const c = spotCentre(s.spot, W, H, bw + pad * 2, bh + pad, s.marginPct);
  return {
    kind: 'text', id: 'stamp', x: c.x, y: c.y, text: s.text, size, color: s.color, font: s.font, bold: s.bold,
    opacity: s.opacity, style: s.style, tile: s.tiled ? { angle: s.angle, gap: s.gap } : undefined,
  };
}
