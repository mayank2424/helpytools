/// <reference lib="webworker" />
/**
 * Markdown to a typeset PDF, entirely in this worker: marked tokenises, a small layout engine places
 * text with real font metrics (fontkit), and pdf-lib writes the file with the Plex fonts embedded.
 */
import { expose } from '../../kit/worker-side';
import { Lexer, type Token, type Tokens } from 'marked';
import { PDFDocument, PDFString, rgb, type PDFFont, type PDFPage, type PDFImage, type RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { FONT_URLS, type FaceKey, type Subset } from './fonts';
import { flattenInline, breakLines, columnWidths, parseDataUrl, decodeEntities, PAGE_SIZES, type Piece, type Style, type LineOut } from './logic';

export interface PdfIn { markdown: string; name: string; paper: 'a4' | 'letter'; margin: 'normal' | 'narrow' | 'wide'; size: number; pageNumbers: boolean }
export interface PdfOut { bytes: ArrayBuffer; pages: number; title: string; images: number; skippedImages: number }

const INK = rgb(0.106, 0.102, 0.09);
const MUTED = rgb(0.36, 0.34, 0.3);
const RULE = rgb(0.8, 0.77, 0.7);
const CODE_BG = rgb(0.955, 0.94, 0.91);
const HEAD_BG = rgb(0.935, 0.915, 0.875);
const LINK = rgb(0.56, 0.29, 0);

interface Face { subset: Subset; fk: FontkitFont; bytes: Uint8Array; pdf?: PDFFont }
interface FontkitFont { unitsPerEm: number; ascent: number; descent: number; hasGlyphForCodePoint(cp: number): boolean; layout(s: string): { advanceWidth: number } }

const NEEDS: [Subset, RegExp][] = [
  ['latin-ext', /[Ā-˿Ḁ-ỿⱠ-Ɀ꜠-\uA7FF]/],
  ['cyrillic', /[Ѐ-џҐґҰұ№]/],
  ['cyrillic-ext', /[Ѡ-ԯᲀ-ᲊ\u2DE0-\u2DFFꙀ-\uA69F]/],
  ['greek', /[Ͱ-Ͽ]/],
  ['vietnamese', /[ĂăĐđĨĩŨũƠơƯưẠ-ỹ₫]/],
];

class Fonts {
  faces = new Map<FaceKey, Face[]>();
  widthCache = new Map<string, number>();
  constructor(private doc: PDFDocument) {}

  async load(text: string, onProgress: (p: number) => void) {
    const wanted = new Set<Subset>(['latin']);
    for (const [s, re] of NEEDS) if (re.test(text)) wanted.add(s);
    const keys = Object.keys(FONT_URLS) as FaceKey[];
    const jobs: Promise<void>[] = [];
    let done = 0;
    const total = keys.reduce((n, k) => n + FONT_URLS[k].filter(([s]) => wanted.has(s)).length, 0);
    for (const k of keys) {
      const list: Face[] = [];
      this.faces.set(k, list);
      for (const [subset, url] of FONT_URLS[k]) {
        if (!wanted.has(subset)) continue;
        const slot = list.length;
        list.push(null as unknown as Face);
        jobs.push(fetch(url).then(async (r) => {
          if (!r.ok) throw new Error(`The ${subset} font did not load (${r.status}).`);
          const bytes = new Uint8Array(await r.arrayBuffer());
          list[slot] = { subset, bytes, fk: fontkit.create(bytes) as unknown as FontkitFont };
          onProgress(++done / total);
        }));
      }
    }
    await Promise.all(jobs);
  }

  /** The first face of a style that has a glyph for this character (latin first). */
  faceFor(key: FaceKey, cp: number): number {
    const list = this.faces.get(key)!;
    for (let i = 0; i < list.length; i++) if (list[i].fk.hasGlyphForCodePoint(cp)) return i;
    return -1;
  }

  /** Split text into runs that each use one face; characters no face has become '?'. */
  runs(key: FaceKey, text: string): { face: number; text: string }[] {
    const out: { face: number; text: string }[] = [];
    for (const ch of text) {
      const cp = ch.codePointAt(0)!;
      let f = cp < 0x80 ? 0 : this.faceFor(key, cp);
      let c = ch;
      if (f < 0) {
        if (cp === 0x00A0 || (cp >= 0x2000 && cp <= 0x200A) || cp === 0x202F) { c = ' '; f = 0; }
        else if (cp === 0xFE0F || cp === 0x200D || cp === 0x200B || cp === 0xFEFF) continue;
        else { c = '?'; f = 0; }
      }
      const last = out[out.length - 1];
      if (last && last.face === f) last.text += c; else out.push({ face: f, text: c });
    }
    return out;
  }

  width(key: FaceKey, text: string, size: number): number {
    const ck = `${key}\u0000${text}`;
    let w = this.widthCache.get(ck);
    if (w === undefined) {
      w = 0;
      for (const r of this.runs(key, text)) {
        const fk = this.faces.get(key)![r.face].fk;
        w += fk.layout(r.text).advanceWidth / fk.unitsPerEm;
      }
      if (this.widthCache.size < 50000) this.widthCache.set(ck, w);
    }
    return w * size;
  }

  async pdfFont(key: FaceKey, face: number): Promise<PDFFont> {
    const f = this.faces.get(key)![face];
    if (!f.pdf) f.pdf = await this.doc.embedFont(f.bytes, { subset: true });
    return f.pdf;
  }

  metrics(key: FaceKey) {
    const fk = this.faces.get(key)![0].fk;
    return { ascent: fk.ascent / fk.unitsPerEm, descent: -fk.descent / fk.unitsPerEm };
  }
}

const keyOf = (s: Style): FaceKey => (s.mono ? (s.bold ? 'MB' : 'M') : s.bold && s.italic ? 'BI' : s.bold ? 'B' : s.italic ? 'I' : 'R');

type Op =
  | { t: 'text'; page: number; x: number; y: number; text: string; key: FaceKey; size: number; color: RGB }
  | { t: 'rect'; page: number; x: number; y: number; w: number; h: number; color: RGB }
  | { t: 'line'; page: number; x1: number; y1: number; x2: number; y2: number; color: RGB; width: number }
  | { t: 'image'; page: number; x: number; y: number; w: number; h: number; img: PDFImage }
  | { t: 'link'; page: number; x: number; y: number; w: number; h: number; url: string };

expose<PdfIn, PdfOut>(async (inp, progress) => {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const fonts = new Fonts(doc);
  progress(0.05, 'Loading fonts');
  await fonts.load(inp.markdown, (p) => progress(0.05 + p * 0.25, 'Loading fonts'));

  const [PW, PH] = PAGE_SIZES[inp.paper];
  const M = inp.margin === 'narrow' ? 36 : inp.margin === 'wide' ? 72 : 56;
  const BASE = inp.size;
  const LH = 1.5;
  const left = M;
  const width = PW - M * 2;
  const bottom = PH - M - (inp.pageNumbers ? 14 : 0);
  const ops: Op[] = [];
  let page = 0;
  let y = M; // distance from the top of the page
  let images = 0;
  let skippedImages = 0;
  const imageCache = new Map<string, PDFImage | null>();

  const newPage = () => { page++; y = M; };
  const ensure = (h: number) => { if (y + h > bottom && y > M + 0.5) newPage(); };
  const measure = (size: number) => (text: string, s: Style) => fonts.width(keyOf(s), text, s.mono ? size * 0.88 : size);

  /** Draw laid-out lines at x within width w; returns nothing, advances y. */
  const drawLines = (lines: LineOut[], x: number, w: number, size: number, o: { color?: RGB; align?: 'left' | 'center' | 'right' | null; lh?: number } = {}) => {
    const lh = size * (o.lh ?? LH);
    const { ascent, descent } = fonts.metrics('R');
    for (const line of lines) {
      ensure(lh);
      const base = y + (lh - (ascent + descent) * size) / 2 + ascent * size;
      const dx = o.align === 'right' ? w - line.width : o.align === 'center' ? (w - line.width) / 2 : 0;
      for (const p of line.parts) {
        const s = p.style;
        const sz = s.mono ? size * 0.88 : size;
        const px = x + dx + p.x;
        if (s.mono && p.text.trim()) ops.push({ t: 'rect', page, x: px - 1.5, y: base + sz * 0.3, w: p.width + 3, h: sz * 1.25, color: CODE_BG });
        const color = s.link ? LINK : s.muted ? MUTED : o.color || INK;
        ops.push({ t: 'text', page, x: px, y: base, text: p.text, key: keyOf(s), size: sz, color });
        if (s.link) {
          ops.push({ t: 'line', page, x1: px, y1: base + size * 0.12, x2: px + p.width, y2: base + size * 0.12, color: LINK, width: 0.5 });
          if (/^(https?:|mailto:)/i.test(s.link)) ops.push({ t: 'link', page, x: px, y: base - size, w: p.width, h: size * 1.3, url: s.link });
        }
        if (s.strike) ops.push({ t: 'line', page, x1: px, y1: base - size * 0.3, x2: px + p.width, y2: base - size * 0.3, color: color, width: 0.6 });
      }
      y += lh;
    }
  };

  const paragraph = (pieces: Piece[], x: number, w: number, size: number, o: { color?: RGB; align?: 'left' | 'center' | 'right' | null } = {}) => {
    if (!pieces.some((p) => p.text.trim() || p.br)) return;
    drawLines(breakLines(pieces, w, measure(size)), x, w, size, o);
  };

  const embedImage = async (href: string): Promise<PDFImage | null> => {
    if (imageCache.has(href)) return imageCache.get(href)!;
    let img: PDFImage | null = null;
    const d = parseDataUrl(href);
    try {
      if (d && d.mime === 'image/png') img = await doc.embedPng(d.bytes);
      else if (d && (d.mime === 'image/jpeg' || d.mime === 'image/jpg')) img = await doc.embedJpg(d.bytes);
    } catch { img = null; }
    imageCache.set(href, img);
    return img;
  };

  const blockImage = async (t: Tokens.Image, x: number, w: number) => {
    const img = await embedImage(t.href);
    if (!img) {
      skippedImages++;
      paragraph([{ text: `[Image: ${t.text || t.href.slice(0, 60)}]`, style: { italic: true, muted: true } }], x, w, BASE * 0.9);
      return;
    }
    images++;
    const maxH = (bottom - M) * 0.6;
    let iw = Math.min(w, img.width * 0.75);
    let ih = (img.height / img.width) * iw;
    if (ih > maxH) { ih = maxH; iw = (img.width / img.height) * ih; }
    ensure(ih + 4);
    ops.push({ t: 'image', page, x, y: y + ih, w: iw, h: ih, img });
    y += ih + BASE * 0.6;
  };

  const gap = (n: number) => { if (y > M + 0.5) y += n; };

  const blocks = async (tokens: Token[], x: number, w: number, depth = 0, color?: RGB): Promise<void> => {
    for (const tok of tokens) {
      switch (tok.type) {
        case 'heading': {
          const t = tok as Tokens.Heading;
          const scale = [0, 2, 1.55, 1.27, 1.12, 1.0, 0.92][t.depth];
          const size = BASE * scale;
          gap(size * (t.depth <= 2 ? 0.9 : 0.7));
          ensure(size * LH + BASE * LH * 2.5); // keep with the next lines
          const pieces = flattenInline(t.tokens as never, { bold: true });
          drawLines(breakLines(pieces, w, measure(size)), x, w, size, { lh: 1.25, color });
          if (t.depth <= 2) { ops.push({ t: 'line', page, x1: x, y1: y + 3, x2: x + w, y2: y + 3, color: RULE, width: t.depth === 1 ? 1 : 0.6 }); y += 7; }
          y += BASE * 0.35;
          break;
        }
        case 'paragraph': {
          const t = tok as Tokens.Paragraph;
          const inl = (t.tokens || []) as Token[];
          const onlyImages = inl.length > 0 && inl.every((c) => c.type === 'image' || (c.type === 'text' && !(c as Tokens.Text).text.trim()) || c.type === 'br');
          if (onlyImages) { for (const c of inl) if (c.type === 'image') await blockImage(c as Tokens.Image, x, w); break; }
          paragraph(flattenInline(inl as never), x, w, BASE, { color });
          y += BASE * 0.6;
          break;
        }
        case 'text': {
          const t = tok as Tokens.Text;
          paragraph(flattenInline((t.tokens as never) || [{ type: 'text', text: t.text }]), x, w, BASE, { color });
          break;
        }
        case 'list': {
          const t = tok as Tokens.List;
          const start = typeof t.start === 'number' ? t.start : 1;
          const indent = BASE * 1.6;
          for (let i = 0; i < t.items.length; i++) {
            const item = t.items[i];
            const marker = item.task ? (item.checked ? '[x]' : '[ ]') : t.ordered ? `${start + i}.` : depth % 2 ? '\u2013' : '•';
            const mStyle: Style = item.task ? { mono: true } : {};
            const mw = measure(BASE)(marker, mStyle);
            ensure(BASE * LH);
            const lh = BASE * LH;
            const { ascent, descent } = fonts.metrics('R');
            const base = y + (lh - (ascent + descent) * BASE) / 2 + ascent * BASE;
            ops.push({ t: 'text', page, x: x + indent - mw - BASE * 0.45, y: base, text: marker, key: keyOf(mStyle), size: mStyle.mono ? BASE * 0.88 : BASE, color: color || INK });
            await blocks(item.tokens.filter((c) => c.type !== 'checkbox'), x + indent, w - indent, depth + 1, color);
            if (t.loose) y += BASE * 0.4;
          }
          if (depth === 0) y += BASE * 0.5;
          break;
        }
        case 'blockquote': {
          const t = tok as Tokens.Blockquote;
          const startPage = page;
          const startY = y;
          await blocks(t.tokens, x + BASE * 1.2, w - BASE * 1.2, depth, MUTED);
          const endY = y - BASE * 0.3;
          for (let p = startPage; p <= page; p++) {
            const y1 = p === startPage ? startY : M;
            const y2 = p === page ? endY : bottom;
            ops.push({ t: 'rect', page: p, x: x + 1, y: y2, w: 2.5, h: y2 - y1, color: RULE });
          }
          break;
        }
        case 'code': {
          const t = tok as Tokens.Code;
          const size = BASE * 0.82;
          const lh = size * 1.45;
          const pad = 8;
          const m = (s: string) => fonts.width('M', s, size);
          const lines: string[] = [];
          for (const raw of t.text.replace(/\t/g, '    ').split('\n')) {
            let cur = '';
            for (const ch of raw) { if (m(cur + ch) > w - pad * 2 && cur) { lines.push(cur); cur = ''; } cur += ch; }
            lines.push(cur);
          }
          gap(BASE * 0.2);
          ensure(lh + pad * 2);
          let segStart = y;
          let segPage = page;
          y += pad;
          const { ascent, descent } = fonts.metrics('M');
          const boxes: { page: number; y1: number; y2: number }[] = [];
          for (const ln of lines) {
            if (y + lh > bottom - pad) { boxes.push({ page: segPage, y1: segStart, y2: y + pad / 2 }); newPage(); segStart = y; segPage = page; y += pad / 2; }
            const base = y + (lh - (ascent + descent) * size) / 2 + ascent * size;
            if (ln) ops.push({ t: 'text', page, x: x + pad, y: base, text: ln, key: 'M', size, color: INK });
            y += lh;
          }
          y += pad;
          boxes.push({ page: segPage, y1: segStart, y2: y });
          // Backgrounds go first so text draws over them.
          for (const b of boxes) ops.unshift({ t: 'rect', page: b.page, x, y: b.y2, w, h: b.y2 - b.y1, color: CODE_BG });
          y += BASE * 0.7;
          break;
        }
        case 'table': {
          const t = tok as Tokens.Table;
          const size = BASE * 0.9;
          const pad = 5;
          const meas = measure(size);
          const cols = t.header.length;
          const cellPieces = (c: Tokens.TableCell, head: boolean) => flattenInline(c.tokens as never, head ? { bold: true } : {});
          const all = [t.header.map((c) => cellPieces(c, true)), ...t.rows.map((r) => r.map((c) => cellPieces(c, false)))];
          const natural = Array.from({ length: cols }, (_, i) => Math.max(...all.map((r) => (r[i] ? breakLines(r[i], 1e9, meas)[0].width : 0))) + pad * 2 + 1);
          const minimum = Array.from({ length: cols }, (_, i) => Math.max(...all.map((r) => Math.max(0, ...(r[i] || []).flatMap((p) => p.text.split(/\s+/)).map((wd) => meas(wd, r[i][0]?.style || {}))))) + pad * 2 + 1);
          const cw = columnWidths(natural, minimum, w);
          const lh = size * 1.4;
          const rowLines = (r: Piece[][]) => r.map((p, i) => breakLines(p || [], cw[i] - pad * 2, meas));
          const drawRow = (r: Piece[][], head: boolean) => {
            const ls = rowLines(r);
            const h = Math.max(1, ...ls.map((l) => l.length)) * lh + pad * 2;
            const fresh = y + h > bottom && y > M + 0.5;
            if (fresh) newPage();
            if (fresh && !head) drawRow(all[0], true);
            if (head) ops.push({ t: 'rect', page, x, y: y + h, w, h, color: HEAD_BG });
            let cx = x;
            const top = y;
            for (let i = 0; i < cols; i++) {
              y = top + pad;
              const align = t.align[i] || null;
              drawLines(ls[i], cx + pad, cw[i] - pad * 2, size, { align, lh: 1.4 });
              cx += cw[i];
            }
            y = top + h;
            ops.push({ t: 'line', page, x1: x, y1: y, x2: x + w, y2: y, color: head ? INK : RULE, width: head ? 0.8 : 0.5 });
          };
          gap(BASE * 0.2);
          drawRow(all[0], true);
          for (const r of all.slice(1)) drawRow(r, false);
          y += BASE * 0.9;
          break;
        }
        case 'hr':
          gap(BASE * 0.4);
          ensure(BASE);
          ops.push({ t: 'line', page, x1: x, y1: y + BASE * 0.4, x2: x + w, y2: y + BASE * 0.4, color: RULE, width: 0.8 });
          y += BASE * 1.3;
          break;
        case 'html': {
          const text = decodeEntities((tok as Tokens.HTML).text.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''));
          if (text.trim()) { paragraph([{ text: text.trim(), style: { muted: true } }], x, w, BASE); y += BASE * 0.6; }
          break;
        }
        case 'space':
        case 'def':
        case 'checkbox':
          break;
        default: {
          const raw = (tok as { text?: string; raw?: string }).text ?? (tok as { raw?: string }).raw ?? '';
          if (raw.trim()) { paragraph([{ text: raw.trim(), style: {} }], x, w, BASE); y += BASE * 0.6; }
        }
      }
    }
  };

  progress(0.35, 'Laying out pages');
  const tokens = new Lexer({ gfm: true }).lex(inp.markdown.replace(/\r\n?/g, '\n'));
  await blocks(tokens, left, width);

  // Write the pages.
  progress(0.6, 'Writing the PDF');
  const pageCount = page + 1;
  const pages: PDFPage[] = Array.from({ length: pageCount }, () => doc.addPage([PW, PH]));
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const pg = pages[op.page];
    if (op.t === 'rect') pg.drawRectangle({ x: op.x, y: PH - op.y, width: op.w, height: op.h, color: op.color });
    else if (op.t === 'line') pg.drawLine({ start: { x: op.x1, y: PH - op.y1 }, end: { x: op.x2, y: PH - op.y2 }, thickness: op.width, color: op.color });
    else if (op.t === 'image') pg.drawImage(op.img, { x: op.x, y: PH - op.y, width: op.w, height: op.h });
    else if (op.t === 'link') {
      const annot = doc.context.obj({
        Type: 'Annot', Subtype: 'Link', Rect: [op.x, PH - op.y - op.h, op.x + op.w, PH - op.y], Border: [0, 0, 0],
        A: { Type: 'Action', S: 'URI', URI: PDFString.of(op.url) },
      });
      pg.node.addAnnot(doc.context.register(annot));
    } else {
      let x = op.x;
      for (const r of fonts.runs(op.key, op.text)) {
        const font = await fonts.pdfFont(op.key, r.face);
        pg.drawText(r.text, { x, y: PH - op.y, size: op.size, font, color: op.color });
        x += fonts.width(op.key, r.text, op.size);
      }
    }
    if (i % 500 === 0) progress(0.6 + (i / ops.length) * 0.3, 'Writing the PDF');
  }
  if (inp.pageNumbers && pageCount > 0) {
    const f = await fonts.pdfFont('M', 0);
    pages.forEach((pg, i) => {
      const label = `${i + 1} / ${pageCount}`;
      const tw = f.widthOfTextAtSize(label, 8);
      pg.drawText(label, { x: (PW - tw) / 2, y: M / 2, size: 8, font: f, color: MUTED });
    });
  }
  const firstHeading = tokens.find((t) => t.type === 'heading') as Tokens.Heading | undefined;
  const title = firstHeading ? firstHeading.text.replace(/[*_`[\]]/g, '') : inp.name.replace(/\.[^.]+$/, '');
  doc.setTitle(title);
  doc.setCreator('HelpyTools Markdown to PDF');
  doc.setProducer('HelpyTools (pdf-lib)');
  doc.setCreationDate(new Date());
  progress(0.95, 'Saving');
  const bytes = await doc.save();
  progress(1);
  return { bytes: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, pages: pageCount, title, images, skippedImages };
}, (r) => [r.bytes]);
