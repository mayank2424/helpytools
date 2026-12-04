/** Modular type scale: each step is the one below it times the ratio. */
export interface Step { step: number; px: number; rem: number }

export const RATIOS: { value: number; label: string }[] = [
  { value: 1.067, label: 'Minor second (1.067)' }, { value: 1.125, label: 'Major second (1.125)' },
  { value: 1.2, label: 'Minor third (1.2)' }, { value: 1.25, label: 'Major third (1.25)' },
  { value: 1.333, label: 'Perfect fourth (1.333)' }, { value: 1.414, label: 'Augmented fourth (1.414)' },
  { value: 1.5, label: 'Perfect fifth (1.5)' }, { value: 1.618, label: 'Golden ratio (1.618)' },
];

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

export function typeScale(base: number, ratio: number, up = 6, down = 2, root = 16): Step[] {
  if (!(base > 0) || !(ratio > 1) || !(root > 0)) return [];
  const out: Step[] = [];
  for (let s = up; s >= -down; s--) {
    const px = base * ratio ** s;
    out.push({ step: s, px: round(px, 2), rem: round(px / root, 3) });
  }
  return out;
}

export function cssVars(scale: Step[]): string {
  return [':root {', ...[...scale].reverse().map((s) => `  --step-${s.step < 0 ? `minus-${-s.step}` : s.step}: ${s.rem}rem; /* ${s.px}px */`), '}'].join('\n');
}
