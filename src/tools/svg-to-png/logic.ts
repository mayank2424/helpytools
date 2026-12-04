/** SVG sizing for rasterising: find the intrinsic size and make it explicit so every browser draws it the same. Pure. */

const UNITS: Record<string, number> = { '': 1, px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };

/** "12.5mm" to CSS pixels; null for percentages, em or anything unparseable. */
export function lengthToPx(v: string | null | undefined): number | null {
  if (!v) return null;
  const m = /^\s*([0-9]*\.?[0-9]+(?:e[-+]?\d+)?)\s*(px|pt|pc|mm|cm|in)?\s*$/i.exec(v);
  if (!m) return null;
  const n = parseFloat(m[1]) * UNITS[(m[2] || '').toLowerCase()];
  return n > 0 && Number.isFinite(n) ? n : null;
}

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return m ? (m[2] ?? m[3] ?? null) : null;
}

export interface PreparedSvg { svg: string; width: number; height: number; viewBox: [number, number, number, number] | null }

/** Returns null when the text is not an SVG document. */
export function prepareSvg(text: string): PreparedSvg | null {
  const src = text.replace(/^﻿/, '');
  const open = /<svg\b[^>]*>/i.exec(src);
  if (!open) return null;
  if (!/<\/svg\s*>/i.test(src) && !/\/>\s*$/.test(open[0])) return null;
  const tag = open[0];
  const vbRaw = attr(tag, 'viewBox');
  let viewBox: PreparedSvg['viewBox'] = null;
  if (vbRaw) {
    const n = vbRaw.trim().split(/[\s,]+/).map(Number);
    if (n.length === 4 && n.every(Number.isFinite) && n[2] > 0 && n[3] > 0) viewBox = n as [number, number, number, number];
  }
  let w = lengthToPx(attr(tag, 'width'));
  let h = lengthToPx(attr(tag, 'height'));
  if (w && !h) h = viewBox ? (w * viewBox[3]) / viewBox[2] : 150;
  else if (h && !w) w = viewBox ? (h * viewBox[2]) / viewBox[3] : 300;
  else if (!w && !h) { w = viewBox ? viewBox[2] : 300; h = viewBox ? viewBox[3] : 150; }
  const width = w!, height = h!;
  let newTag = tag.replace(/\s(width|height)\s*=\s*("[^"]*"|'[^']*')/gi, '');
  const extra = ` width="${width}" height="${height}"${/\sxmlns\s*=/.test(tag) ? '' : ' xmlns="http://www.w3.org/2000/svg"'}`;
  newTag = newTag.replace(/^<svg\b/i, `<svg${extra}`);
  return { svg: src.slice(0, open.index) + newTag + src.slice(open.index + tag.length), width, height, viewBox };
}

/** Output pixel size for a chosen scale or width. */
export function outputSize(w: number, h: number, opt: { mode: 'scale'; scale: number } | { mode: 'width'; width: number }): { width: number; height: number } {
  const s = opt.mode === 'scale' ? opt.scale : opt.width / w;
  return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) };
}
