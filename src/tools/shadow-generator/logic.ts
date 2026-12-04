/** Layered box-shadow builder. */
import { parseColor, num } from '../color-converter/logic';

export interface Layer { x: number; y: number; blur: number; spread: number; color: string; opacity: number; inset: boolean }

const px = (n: number) => (n === 0 ? '0' : `${num(n, 1)}px`);

/** One layer as CSS, e.g. "0 4px 12px 0 rgba(0, 0, 0, 0.2)". Throws a plain sentence on bad values. */
export function layerCss(l: Layer, n = 1): string {
  for (const [k, v] of [['X offset', l.x], ['Y offset', l.y], ['Blur', l.blur], ['Spread', l.spread], ['Opacity', l.opacity]] as const) {
    if (!Number.isFinite(v)) throw new Error(`Layer ${n}: ${k} must be a number.`);
  }
  if (l.blur < 0) throw new Error(`Layer ${n}: blur cannot be negative.`);
  if (l.opacity < 0 || l.opacity > 100) throw new Error(`Layer ${n}: opacity must be from 0 to 100.`);
  const c = parseColor(l.color);
  if (!c) throw new Error(`Layer ${n}: "${l.color}" is not a colour.`);
  const a = num((c.a * l.opacity) / 100, 3);
  const rgb = [c.r, c.g, c.b].map((v) => Math.round(v * 255)).join(', ');
  return `${l.inset ? 'inset ' : ''}${px(l.x)} ${px(l.y)} ${px(l.blur)} ${px(l.spread)} rgba(${rgb}, ${a})`;
}

export function shadowValue(layers: Layer[]): string {
  if (!layers.length) return 'none';
  return layers.map((l, i) => layerCss(l, i + 1)).join(', ');
}

/** Multi-line CSS declaration, one layer per line when there are several. */
export function shadowCss(layers: Layer[]): string {
  if (layers.length <= 1) return `box-shadow: ${shadowValue(layers)};`;
  return `box-shadow:\n  ${layers.map((l, i) => layerCss(l, i + 1)).join(',\n  ')};`;
}
