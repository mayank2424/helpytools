/** Geometry and SVG output for waveform images in the Ledger style. Pure, shared by the canvas preview. */

export type WaveStyle = 'bars' | 'mirror' | 'line';
export type Theme = 'paper' | 'ink' | 'amber';

export const THEMES: Record<Theme, { label: string; bg: string; wave: string; accent: string; muted: string; rule: string }> = {
  paper: { label: 'Paper', bg: '#F3EFE6', wave: '#1B1A17', accent: '#B45F06', muted: '#5C574C', rule: '#B9B09D' },
  ink: { label: 'Ink', bg: '#161512', wave: '#EDE7DA', accent: '#E9A23B', muted: '#A9A293', rule: '#575145' },
  amber: { label: 'Amber', bg: '#F6E3C6', wave: '#8F4A00', accent: '#1B1A17', muted: '#5C574C', rule: '#B9B09D' },
};

export const SIZES = [
  { id: '1200x630', label: 'Link preview, 1200 x 630', w: 1200, h: 630 },
  { id: '1080x1080', label: 'Square post, 1080 x 1080', w: 1080, h: 1080 },
  { id: '1080x1920', label: 'Story, 1080 x 1920', w: 1080, h: 1920 },
  { id: '1600x400', label: 'Banner, 1600 x 400', w: 1600, h: 400 },
];

export interface Layout {
  w: number; h: number; pad: number;
  wave: { x: number; y: number; w: number; h: number };
  title: { x: number; y: number; size: number } | null;
  foot: { y: number; size: number } | null;
}

export function layout(w: number, h: number, showText: boolean): Layout {
  const pad = Math.round(Math.min(w, h) * 0.07);
  if (!showText) return { w, h, pad, wave: { x: pad, y: pad, w: w - 2 * pad, h: h - 2 * pad }, title: null, foot: null };
  const size = Math.round(Math.max(18, Math.min(w, h) * 0.05));
  const top = pad + size * 1.6;
  const foot = Math.round(size * 0.6);
  return { w, h, pad, title: { x: pad, y: pad + size, size }, foot: { y: h - pad, size: foot }, wave: { x: pad, y: top + size * 0.6, w: w - 2 * pad, h: h - top - pad - foot * 2.6 - size * 0.6 } };
}

/** Rectangles for a bar waveform from per-column [min, max] pairs. Bars are mirrored around the centre line. */
export function bars(cols: Float32Array, box: Layout['wave'], barW: number, gap: number): { x: number; y: number; w: number; h: number }[] {
  const n = cols.length / 2;
  const count = Math.max(1, Math.floor((box.w + gap) / (barW + gap)));
  const out: { x: number; y: number; w: number; h: number }[] = [];
  let peak = 0;
  for (let i = 0; i < cols.length; i++) peak = Math.max(peak, Math.abs(cols[i]));
  const scale = peak > 0 ? 1 / peak : 1;
  const mid = box.y + box.h / 2;
  for (let b = 0; b < count; b++) {
    const i0 = Math.floor((b * n) / count); const i1 = Math.max(i0 + 1, Math.floor(((b + 1) * n) / count));
    let a = 0;
    for (let i = i0; i < i1 && i < n; i++) a = Math.max(a, Math.abs(cols[i * 2]), Math.abs(cols[i * 2 + 1]));
    const hh = Math.max(barW, a * scale * box.h);
    out.push({ x: box.x + b * (barW + gap), y: mid - hh / 2, w: barW, h: hh });
  }
  return out;
}

/** Closed outline path (top edge from max, bottom edge from min) for the "line" and "mirror" styles. */
export function outlinePath(cols: Float32Array, box: Layout['wave'], mirror: boolean): string {
  const n = cols.length / 2;
  let peak = 0;
  for (let i = 0; i < cols.length; i++) peak = Math.max(peak, Math.abs(cols[i]));
  const s = peak > 0 ? 1 / peak : 1;
  const mid = box.y + box.h / 2;
  const x = (i: number) => (box.x + (i / Math.max(1, n - 1)) * box.w).toFixed(1);
  const top: string[] = []; const bot: string[] = [];
  for (let i = 0; i < n; i++) {
    const hi = mirror ? Math.max(Math.abs(cols[i * 2]), Math.abs(cols[i * 2 + 1])) : cols[i * 2 + 1];
    const lo = mirror ? -hi : cols[i * 2];
    top.push(`${x(i)},${(mid - hi * s * box.h / 2).toFixed(1)}`);
    bot.push(`${x(i)},${(mid - lo * s * box.h / 2).toFixed(1)}`);
  }
  return `M${top.join('L')}L${bot.reverse().join('L')}Z`;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface Spec { w: number; h: number; theme: Theme; style: WaveStyle; barW: number; gap: number; title: string; caption: string; showText: boolean }

export function toSvg(cols: Float32Array, spec: Spec): string {
  const t = THEMES[spec.theme];
  const L = layout(spec.w, spec.h, spec.showText);
  const parts: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" width="${spec.w}" height="${spec.h}" viewBox="0 0 ${spec.w} ${spec.h}">`,
    `<rect width="${spec.w}" height="${spec.h}" fill="${t.bg}"/>`];
  if (spec.style === 'bars') {
    parts.push(`<g fill="${t.wave}">`);
    for (const r of bars(cols, L.wave, spec.barW, spec.gap)) parts.push(`<rect x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${r.w}" height="${r.h.toFixed(1)}" rx="${Math.min(r.w / 2, 3)}"/>`);
    parts.push('</g>');
  } else {
    parts.push(`<path d="${outlinePath(cols, L.wave, spec.style === 'mirror')}" fill="${t.wave}"/>`);
  }
  if (L.title && L.foot) {
    parts.push(`<text x="${L.title.x}" y="${L.title.y}" font-family="IBM Plex Mono, Plex Mono, ui-monospace, monospace" font-weight="600" font-size="${L.title.size}" fill="${t.wave}">${esc(spec.title)}</text>`);
    parts.push(`<line x1="${L.pad}" y1="${L.title.y + L.title.size * 0.6}" x2="${spec.w - L.pad}" y2="${L.title.y + L.title.size * 0.6}" stroke="${t.rule}" stroke-width="2" stroke-dasharray="6 6"/>`);
    parts.push(`<line x1="${L.pad}" y1="${L.foot.y - L.foot.size * 1.8}" x2="${spec.w - L.pad}" y2="${L.foot.y - L.foot.size * 1.8}" stroke="${t.rule}" stroke-width="2" stroke-dasharray="6 6"/>`);
    parts.push(`<text x="${L.pad}" y="${L.foot.y}" font-family="IBM Plex Mono, Plex Mono, ui-monospace, monospace" font-size="${L.foot.size}" fill="${t.muted}">${esc(spec.caption)}</text>`);
    parts.push(`<text x="${spec.w - L.pad}" y="${L.foot.y}" text-anchor="end" font-family="IBM Plex Mono, Plex Mono, ui-monospace, monospace" font-size="${L.foot.size}" fill="${t.accent}">helpytools.site</text>`);
  }
  parts.push('</svg>');
  return parts.join('');
}
