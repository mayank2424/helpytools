import { SITE } from '../data/site';
/**
 * Statements: every job prints a small Ledger receipt. It renders as HTML on the page and
 * as a 1200 by 675 PNG (X's large image size) for saving and posting.
 */
import type { StatementData, ToolMeta } from './types';
import { h } from './dom';
import { stampDate } from './format';

export const ATTRIBUTION = `${SITE.host} · by @mayank0324`;
const MAX_LINES_PNG = 8;

export function renderStatement(data: StatementData, meta: Pick<ToolMeta, 'name' | 'slug'>, opts: { sample?: boolean } = {}): HTMLElement {
  const lines = data.lines.map((l) => h('div', { class: 'statement__line' }, h('span', null, l.label), h('span', null, l.value)));
  return h('figure', { class: 'statement', 'aria-label': `${data.title} statement`, style: 'margin:0' },
    h('div', { class: 'statement__head' }, h('span', null, `HELPYTOOLS · ${meta.name.toUpperCase()}`), h('span', null, stampDate())),
    h('p', { class: 'statement__title' }, data.title),
    h('div', { class: 'statement__dash' }),
    lines,
    data.total ? h('div', { class: 'statement__total' }, h('span', null, data.total.label), h('span', null, data.total.value)) : null,
    h('p', { class: 'statement__foot' }, data.note ? `${data.note} ` : '', '0 bytes uploaded. ', ATTRIBUTION),
    opts.sample ? h('span', { class: 'stamp' }, 'SAMPLE') : null,
  );
}

const C = {
  bg: '#E7E1D3', paper: '#FBF9F4', ink: '#1B1A17', muted: '#5C574C', dash: '#B9B09D', amber: '#B45F06', amberText: '#8F4A00',
};

async function ensureFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all([
    document.fonts.load('700 40px "Plex Mono"'), document.fonts.load('400 20px "Plex Mono"'),
    document.fonts.load('600 52px "Plex Sans"'), document.fonts.load('400 20px "Plex Sans"'),
  ]).catch(() => undefined);
}

/** Trim text with an ellipsis to fit a width. */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/** Wrap text into at most `maxLines` lines. */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > max && line) { out.push(line); line = w; } else line = test;
  }
  if (line) out.push(line);
  if (out.length > maxLines) { const kept = out.slice(0, maxLines); kept[maxLines - 1] = fit(ctx, `${kept[maxLines - 1]} ${out.slice(maxLines).join(' ')}`, max); return kept; }
  return out;
}

export async function statementToPng(data: StatementData, meta: Pick<ToolMeta, 'name' | 'slug'>, opts: { sample?: boolean; headline?: string } = {}): Promise<Blob> {
  await ensureFonts();
  const W = 1200, H = 675;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

  // Left column: wordmark, headline, attribution.
  const L = 72;
  ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
  roundRect(ctx, L, 96, 44, 36, 7); ctx.stroke();
  ctx.fillStyle = C.ink; ctx.fillRect(L + 1, 132, 44, 4);
  ctx.font = '600 15px "Plex Mono", monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.fillText('fn', L + 22, 114);
  ctx.textAlign = 'left'; ctx.font = '700 28px "Plex Mono", monospace'; ctx.fillText(SITE.name, L + 58, 114);

  const headline = opts.headline || (data.total ? `${data.total.value}` : data.title);
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 64px "Plex Mono", monospace'; ctx.fillStyle = C.amber;
  const hl = wrap(ctx, headline, 520, 2);
  hl.forEach((t, i) => ctx.fillText(t, L, 250 + i * 70));
  const subY = 250 + hl.length * 70 + 4;
  ctx.font = '600 34px "Plex Sans", sans-serif'; ctx.fillStyle = C.ink;
  const sub = data.total ? `${data.total.label.charAt(0)}${data.total.label.slice(1).toLowerCase()}` : meta.name;
  wrap(ctx, sub, 520, 2).forEach((t, i) => ctx.fillText(t, L, subY + i * 42));
  ctx.font = '400 20px "Plex Mono", monospace'; ctx.fillStyle = C.muted;
  ctx.fillText(fit(ctx, `${SITE.host}/${meta.slug}`, 520), L, H - 112);
  ctx.fillText('by @mayank0324 · 0 bytes uploaded', L, H - 80);

  // Right column: the receipt, slightly rotated.
  const RW = 440, RX = W - RW - 64;
  const lines = data.lines.slice(0, MAX_LINES_PNG);
  const RH = 150 + lines.length * 34 + (data.total ? 70 : 0) + 30;
  const RY = Math.max(40, (H - RH) / 2);
  ctx.save();
  ctx.translate(RX + RW / 2, RY + RH / 2); ctx.rotate((2 * Math.PI) / 180); ctx.translate(-(RX + RW / 2), -(RY + RH / 2));
  ctx.shadowColor = 'rgba(27,26,23,0.18)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 24;
  ctx.fillStyle = C.paper; ctx.fillRect(RX, RY, RW, RH);
  ctx.shadowColor = 'transparent';
  const px = RX + 30; const pr = RX + RW - 30;
  ctx.font = '400 13px "Plex Mono", monospace'; ctx.fillStyle = C.muted;
  ctx.fillText(fit(ctx, meta.name.toUpperCase(), 250), px, RY + 40);
  ctx.textAlign = 'right'; ctx.fillText(stampDate(), pr, RY + 40); ctx.textAlign = 'left';
  ctx.font = '700 19px "Plex Mono", monospace'; ctx.fillStyle = C.ink;
  ctx.fillText(fit(ctx, data.title.toUpperCase(), RW - 60), px, RY + 76);
  dashed(ctx, px, pr, RY + 98);
  ctx.font = '400 16px "Plex Mono", monospace';
  lines.forEach((l, i) => {
    const y = RY + 130 + i * 34;
    ctx.textAlign = 'right'; const vw = Math.min(ctx.measureText(l.value).width, 200); ctx.fillText(fit(ctx, l.value, 200), pr, y);
    ctx.textAlign = 'left'; ctx.fillText(fit(ctx, l.label, RW - 60 - vw - 16), px, y);
  });
  let y = RY + 130 + lines.length * 34;
  if (data.total) {
    ctx.fillStyle = C.ink; ctx.fillRect(px, y - 8, pr - px, 2); ctx.fillRect(px, y - 3, pr - px, 2);
    ctx.font = '700 17px "Plex Mono", monospace'; ctx.fillText(fit(ctx, data.total.label, 200), px, y + 36);
    ctx.font = '700 30px "Plex Mono", monospace'; ctx.fillStyle = C.amber; ctx.textAlign = 'right';
    ctx.fillText(fit(ctx, data.total.value, 200), pr, y + 38); ctx.textAlign = 'left';
    y += 70;
  }
  if (opts.sample) {
    ctx.save(); ctx.translate(pr - 70, RY + 120); ctx.rotate((-12 * Math.PI) / 180);
    ctx.strokeStyle = C.amberText; ctx.lineWidth = 2.5; ctx.strokeRect(-56, -20, 112, 34);
    ctx.font = '700 16px "Plex Mono", monospace'; ctx.fillStyle = C.amberText; ctx.textAlign = 'center'; ctx.fillText('SAMPLE', 0, 3);
    ctx.restore();
  }
  ctx.restore();

  return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not draw the statement.'))), 'image/png'));
}

function dashed(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number) {
  ctx.save(); ctx.strokeStyle = C.dash; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, hh: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
  ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** Text for "Post on X": no link in the main post (link goes in a reply). */
export function postText(data: StatementData, meta: Pick<ToolMeta, 'name'>): string {
  const lead = data.total ? `${data.total.label.charAt(0)}${data.total.label.slice(1).toLowerCase()}: ${data.total.value}` : data.title;
  return `${lead}. Done with ${meta.name} on ${SITE.name}, right in my browser. Nothing uploaded.`;
}
