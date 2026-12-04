/** Dominant colours by k-means (k-means++ start, seeded so results repeat), plus colour formats. Pure. */

export type RGB = [number, number, number];
export interface Swatch { rgb: RGB; share: number }

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Opaque pixels from RGBA, sampled down to at most `max`. */
export function samplePixels(rgba: Uint8Array | Uint8ClampedArray, max = 40000): RGB[] {
  const n = rgba.length / 4;
  const step = Math.max(1, Math.floor(n / max));
  const out: RGB[] = [];
  for (let i = 0; i < n; i += step) if (rgba[i * 4 + 3] >= 128) out.push([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]]);
  return out;
}

const d2 = (a: RGB, b: RGB) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

export function kmeans(px: RGB[], k: number, iterations = 12, seed = 7): Swatch[] {
  if (!px.length) return [];
  const rand = rng(seed);
  k = Math.min(k, px.length);
  const centers: RGB[] = [px[Math.floor(rand() * px.length)].slice() as RGB];
  const dist = new Float64Array(px.length).fill(Infinity);
  while (centers.length < k) {
    let sum = 0;
    const c = centers[centers.length - 1];
    for (let i = 0; i < px.length; i++) { dist[i] = Math.min(dist[i], d2(px[i], c)); sum += dist[i]; }
    if (sum === 0) break;
    let left = rand() * sum;
    let j = 0;
    while (j < px.length - 1) { left -= dist[j]; if (left <= 0) break; j++; }
    centers.push(px[j].slice() as RGB);
  }
  const assign = new Int32Array(px.length);
  for (let it = 0; it < iterations; it++) {
    const acc = centers.map(() => [0, 0, 0, 0]);
    let moved = false;
    for (let i = 0; i < px.length; i++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < centers.length; c++) { const d = d2(px[i], centers[c]); if (d < bd) { bd = d; best = c; } }
      if (assign[i] !== best) moved = true;
      assign[i] = best;
      const a = acc[best]; a[0] += px[i][0]; a[1] += px[i][1]; a[2] += px[i][2]; a[3]++;
    }
    acc.forEach((a, c) => { if (a[3]) centers[c] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
    if (!moved && it > 0) break;
  }
  const counts = new Array(centers.length).fill(0);
  for (let i = 0; i < px.length; i++) counts[assign[i]]++;
  return centers.map((c, i) => ({ rgb: c.map((v) => Math.round(v)) as RGB, share: counts[i] / px.length }))
    .filter((s) => s.share > 0).sort((a, b) => b.share - a.share);
}

export const hex = (c: RGB) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
export const rgbText = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

export function hsl(c: RGB): [number, number, number] {
  const [r, g, b] = c.map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, Math.round(l * 100)];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let hue = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue *= 60;
  return [Math.round(hue), Math.round(s * 100), Math.round(l * 100)];
}
export const hslText = (c: RGB) => { const [a, b, l] = hsl(c); return `hsl(${a}, ${b}%, ${l}%)`; };

/** Rough luminance test, to pick readable text on a swatch. */
export const isLight = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 150;

export function exportAs(kind: 'css' | 'tailwind' | 'json' | 'scss', sw: Swatch[], name = 'palette'): string {
  const list = sw.map((s, i) => ({ key: `${name}-${(i + 1) * 100}`, hex: hex(s.rgb), s }));
  if (kind === 'css') return `:root {\n${list.map((x) => `  --${x.key}: ${x.hex};`).join('\n')}\n}\n`;
  if (kind === 'scss') return `${list.map((x) => `$${x.key}: ${x.hex};`).join('\n')}\n`;
  if (kind === 'tailwind') return `// tailwind.config.js, inside theme.extend\ncolors: {\n  ${name}: {\n${list.map((x, i) => `    ${(i + 1) * 100}: '${x.hex}',`).join('\n')}\n  },\n},\n`;
  return `${JSON.stringify(list.map((x) => ({ hex: x.hex, rgb: x.s.rgb, hsl: hsl(x.s.rgb), share: Math.round(x.s.share * 1000) / 10 })), null, 2)}\n`;
}
