/** Charts from a table: group rows by a label column, total a number column, and draw bars, a line or a pie as SVG. */
import { num } from '../csv-studio/logic';

export type Agg = 'sum' | 'average' | 'count';
export type ChartType = 'bar' | 'line' | 'pie';
export interface Series { labels: string[]; values: number[]; valueName: string; labelName: string }

/** Group by the label column. `count` counts rows; `sum` and `average` use the value column and skip cells that are not numbers. */
export function series(rows: string[][], labelCol: number, valueCol: number, agg: Agg, opts: { limit?: number; sort?: 'value' | 'label' | 'none' } = {}): Series {
  if (rows.length < 2) return { labels: [], values: [], valueName: '', labelName: '' };
  const groups = new Map<string, { sum: number; n: number; rows: number }>();
  for (const r of rows.slice(1)) {
    const label = (r[labelCol] ?? '').trim() || '(blank)';
    const g = groups.get(label) || { sum: 0, n: 0, rows: 0 };
    g.rows++;
    const v = num(r[valueCol] ?? '');
    if (v !== null) { g.sum += v; g.n++; }
    groups.set(label, g);
  }
  let items = [...groups.entries()].map(([label, g]) => ({ label, value: agg === 'count' ? g.rows : agg === 'sum' ? g.sum : g.n ? g.sum / g.n : 0 }));
  const sort = opts.sort ?? 'none';
  if (sort === 'value') items.sort((a, b) => b.value - a.value);
  if (sort === 'label') items.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  const limit = opts.limit ?? 12;
  if (items.length > limit) {
    const rest = items.slice(limit - 1);
    items = [...items.slice(0, limit - 1), { label: `Other (${rest.length})`, value: agg === 'average' ? rest.reduce((n, x) => n + x.value, 0) / rest.length : rest.reduce((n, x) => n + x.value, 0) }];
  }
  const head = rows[0];
  return { labels: items.map((x) => x.label), values: items.map((x) => Math.round(x.value * 100) / 100), labelName: head[labelCol] || `Column ${labelCol + 1}`, valueName: agg === 'count' ? 'Rows' : `${agg === 'sum' ? 'Total' : 'Average'} ${head[valueCol] || `column ${valueCol + 1}`}` };
}

/** A tidy axis: a round step and a top value at or above the largest number. */
export function axis(max: number, ticks = 4): { top: number; step: number } {
  if (!(max > 0)) return { top: 1, step: 1 };
  const raw = max / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) as number;
  return { top: Math.ceil(max / step) * step, step };
}

export const PALETTE = ['#C2410C', '#2B4BD6', '#15803D', '#B45309', '#7C3AED', '#0E7490', '#BE185D', '#4D7C0F', '#9A3412', '#1D4ED8', '#047857', '#6B7280'];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const fmt = (n: number) => (Math.abs(n) >= 1000 ? n.toLocaleString('en-US', { maximumFractionDigits: 0 }) : String(Math.round(n * 100) / 100));

/** The chart as a standalone SVG string (also what gets downloaded). Colours are fixed so the file looks the same anywhere. */
export function chartSvg(s: Series, type: ChartType, title = ''): string {
  const W = 880, H = 500, ink = '#2B2219', soft = '#6A5B49', line = '#E7DDCC';
  const font = `font-family="system-ui, -apple-system, Segoe UI, sans-serif"`;
  const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(title || `${s.valueName} by ${s.labelName}`)}"><rect width="${W}" height="${H}" fill="#FFFCF6"/>` +
    `<text x="32" y="40" ${font} font-size="20" font-weight="700" fill="${ink}">${esc(title || `${s.valueName} by ${s.labelName}`)}</text>`;
  if (!s.values.length) return `${head}<text x="32" y="80" ${font} font-size="15" fill="${soft}">Nothing to chart yet.</text></svg>`;
  if (type === 'pie') {
    const total = s.values.reduce((n, v) => n + Math.max(0, v), 0) || 1;
    const cx = 250, cy = 280, R = 170, r = 92;
    let a = -Math.PI / 2;
    const arcs = s.values.map((v, i) => {
      const frac = Math.max(0, v) / total;
      const b = a + frac * Math.PI * 2;
      const p = (ang: number, rad: number) => `${(cx + rad * Math.cos(ang)).toFixed(2)} ${(cy + rad * Math.sin(ang)).toFixed(2)}`;
      const big = frac > 0.5 ? 1 : 0;
      const d = frac >= 0.9999
        ? `M ${cx - R} ${cy} a ${R} ${R} 0 1 0 ${R * 2} 0 a ${R} ${R} 0 1 0 ${-R * 2} 0 M ${cx - r} ${cy} a ${r} ${r} 0 1 1 ${r * 2} 0 a ${r} ${r} 0 1 1 ${-r * 2} 0`
        : `M ${p(a, R)} A ${R} ${R} 0 ${big} 1 ${p(b, R)} L ${p(b, r)} A ${r} ${r} 0 ${big} 0 ${p(a, r)} Z`;
      a = b;
      return `<path d="${d}" fill="${PALETTE[i % PALETTE.length]}" fill-rule="evenodd" stroke="#FFFCF6" stroke-width="2"/>`;
    }).join('');
    const legend = s.labels.map((l, i) => `<rect x="490" y="${92 + i * 30}" width="14" height="14" rx="4" fill="${PALETTE[i % PALETTE.length]}"/><text x="514" y="${104 + i * 30}" ${font} font-size="14" fill="${ink}">${esc(short(l, 26))}</text><text x="${W - 32}" y="${104 + i * 30}" ${font} font-size="14" fill="${soft}" text-anchor="end">${fmt(s.values[i])} · ${Math.round((Math.max(0, s.values[i]) / total) * 100)}%</text>`).join('');
    return `${head}${arcs}<text x="${cx}" y="${cy - 4}" ${font} font-size="26" font-weight="700" fill="${ink}" text-anchor="middle">${fmt(total)}</text><text x="${cx}" y="${cy + 20}" ${font} font-size="13" fill="${soft}" text-anchor="middle">${esc(short(s.valueName, 24))}</text>${legend}</svg>`;
  }
  const L = 72, R = W - 32, T = 72, B = H - 86;
  const max = Math.max(0, ...s.values);
  const ax = axis(max);
  const y = (v: number) => B - (Math.max(0, v) / ax.top) * (B - T);
  let grid = '';
  for (let v = 0; v <= ax.top + 1e-9; v += ax.step) grid += `<line x1="${L}" x2="${R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="${line}"/><text x="${L - 10}" y="${(y(v) + 4).toFixed(1)}" ${font} font-size="12" fill="${soft}" text-anchor="end">${fmt(v)}</text>`;
  const n = s.values.length, slot = (R - L) / n;
  const xs = s.values.map((_, i) => L + slot * i + slot / 2);
  const tilt = n > 7;
  const labels = s.labels.map((l, i) => tilt
    ? `<text transform="translate(${xs[i].toFixed(1)} ${B + 16}) rotate(-35)" ${font} font-size="12" fill="${soft}" text-anchor="end">${esc(short(l, 16))}</text>`
    : `<text x="${xs[i].toFixed(1)}" y="${B + 22}" ${font} font-size="12.5" fill="${soft}" text-anchor="middle">${esc(short(l, Math.max(6, Math.floor(slot / 8))))}</text>`).join('');
  let marks = '';
  if (type === 'bar') {
    const bw = Math.min(64, slot * 0.68);
    marks = s.values.map((v, i) => `<rect x="${(xs[i] - bw / 2).toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0, B - y(v)).toFixed(1)}" rx="6" fill="${PALETTE[0]}"/>${n <= 12 ? `<text x="${xs[i].toFixed(1)}" y="${(y(v) - 7).toFixed(1)}" ${font} font-size="12" font-weight="600" fill="${ink}" text-anchor="middle">${fmt(v)}</text>` : ''}`).join('');
  } else {
    const pts = s.values.map((v, i) => `${xs[i].toFixed(1)},${y(v).toFixed(1)}`);
    marks = `<polygon points="${xs[0].toFixed(1)},${B} ${pts.join(' ')} ${xs[n - 1].toFixed(1)},${B}" fill="${PALETTE[0]}" opacity="0.12"/><polyline points="${pts.join(' ')}" fill="none" stroke="${PALETTE[0]}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
      s.values.map((v, i) => `<circle cx="${xs[i].toFixed(1)}" cy="${y(v).toFixed(1)}" r="4.5" fill="#FFFCF6" stroke="${PALETTE[0]}" stroke-width="2.5"/>`).join('');
  }
  const note = title ? `<text x="${L}" y="${H - 16}" ${font} font-size="12.5" fill="${soft}">${esc(s.valueName)} by ${esc(s.labelName)}</text>` : '';
  return `${head}${grid}${marks}${labels}${note}</svg>`;
}
