/** Build CSS gradients from a list of colour stops. */
import { parseColor, toHex, NOT_A_COLOUR } from '../color-converter/logic';

export interface Stop { color: string; pos: number }
export interface GradientState {
  type: 'linear' | 'radial';
  angle: number;
  shape: 'circle' | 'ellipse';
  at: string;
  stops: Stop[];
}

export const POSITIONS = ['center', 'top', 'bottom', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right'];

/** Returns the CSS gradient value, or throws an Error with a plain sentence. */
export function gradientValue(s: GradientState): string {
  if (s.stops.length < 2) throw new Error('A gradient needs at least two colour stops.');
  const stops = s.stops.map((st, i) => {
    const c = parseColor(st.color);
    if (!c) throw new Error(`Stop ${i + 1}: ${NOT_A_COLOUR(st.color.trim())}`);
    if (!Number.isFinite(st.pos) || st.pos < 0 || st.pos > 100) throw new Error(`Stop ${i + 1}: the position must be a number from 0 to 100.`);
    return `${toHex(c)} ${round(st.pos)}%`;
  }).join(', ');
  if (s.type === 'linear') {
    if (!Number.isFinite(s.angle)) throw new Error('The angle must be a number of degrees.');
    return `linear-gradient(${round(((s.angle % 360) + 360) % 360)}deg, ${stops})`;
  }
  return `radial-gradient(${s.shape} at ${s.at}, ${stops})`;
}

const round = (n: number) => String(Math.round(n * 10) / 10);

export const gradientCss = (s: GradientState) => `background: ${gradientValue(s)};`;

/** Move item i by d (minus one is up), returning a new array. */
export function move<T>(list: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const out = list.slice();
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** A new stop placed in the biggest gap, coloured like its left neighbour. */
export function addStop(stops: Stop[]): Stop[] {
  const sorted = stops.slice().sort((a, b) => a.pos - b.pos);
  let best = { at: 50, gap: -1, color: sorted[0]?.color || '#888888' };
  for (let i = 0; i < sorted.length - 1; i++) {
    const gap = sorted[i + 1].pos - sorted[i].pos;
    if (gap > best.gap) best = { at: Math.round((sorted[i].pos + sorted[i + 1].pos) / 2), gap, color: sorted[i].color };
  }
  return [...stops, { color: best.color, pos: best.at }];
}
