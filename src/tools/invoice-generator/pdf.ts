/**
 * Lays out the invoice PDF with pdf-lib. Runs in the worker (and in unit tests): no DOM.
 * Fonts arrive as plain TrueType bytes: [latin, latin-ext] for regular and bold. Each character is drawn with
 * the first font that has it, so text like "₹1,200" or "Łódź" renders with real glyphs.
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { computeTotals, formatMoney, formatQty, type Currency, type LineInput } from './logic';

export interface InvoiceData {
  paper: 'A4' | 'Letter';
  fromName: string;
  fromDetails: string;
  toName: string;
  toDetails: string;
  number: string;
  issueDate: string;
  dueDate: string;
  currency: Currency;
  taxLabel: string;
  taxPct: string;
  discountType: 'percent' | 'amount';
  discount: string;
  items: LineInput[];
  notes: string;
  logo?: { bytes: Uint8Array; type: 'png' | 'jpg' } | null;
}

export interface FontBytes { regular: Uint8Array[]; bold: Uint8Array[] }

const INK = rgb(0.106, 0.102, 0.09);
const MUTED = rgb(0.36, 0.34, 0.3);
const RULE = rgb(0.85, 0.82, 0.76);
const BAND = rgb(0.953, 0.937, 0.902);
const ACCENT = rgb(0.706, 0.373, 0.024);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-02" -> "2 Dec 2026"; anything else is returned as typed. */
export function prettyDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return iso.trim();
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] || m[2]} ${m[1]}`;
}

interface Face { pdf: PDFFont[]; has: ((cp: number) => boolean)[] }

class Writer {
  constructor(private face: Face) {}
  runs(text: string): [number, string][] {
    const out: [number, string][] = [];
    for (const ch of text) {
      const cp = ch.codePointAt(0)!;
      let idx = this.face.has.findIndex((h) => h(cp));
      if (idx < 0) idx = 0;
      if (out.length && out[out.length - 1][0] === idx) out[out.length - 1][1] += ch;
      else out.push([idx, ch]);
    }
    return out;
  }
  width(text: string, size: number): number {
    return this.runs(text).reduce((w, [i, t]) => w + this.face.pdf[i].widthOfTextAtSize(t, size), 0);
  }
  draw(page: PDFPage, text: string, x: number, y: number, size: number, color = INK) {
    let cx = x;
    for (const [i, t] of this.runs(text)) {
      page.drawText(t, { x: cx, y, size, font: this.face.pdf[i], color });
      cx += this.face.pdf[i].widthOfTextAtSize(t, size);
    }
  }
  right(page: PDFPage, text: string, xRight: number, y: number, size: number, color = INK) {
    this.draw(page, text, xRight - this.width(text, size), y, size, color);
  }
  /** Greedy word wrap; very long words are split by character. */
  wrap(text: string, size: number, max: number): string[] {
    const lines: string[] = [];
    for (const para of text.replace(/\r/g, '').split('\n')) {
      let line = '';
      for (const word of para.split(/ +/)) {
        const tryLine = line ? `${line} ${word}` : word;
        if (this.width(tryLine, size) <= max) { line = tryLine; continue; }
        if (line) lines.push(line);
        line = '';
        let chunk = '';
        for (const ch of word) {
          if (this.width(chunk + ch, size) > max && chunk) { lines.push(chunk); chunk = ''; }
          chunk += ch;
        }
        line = chunk;
      }
      lines.push(line);
    }
    return lines;
  }
}

async function face(doc: PDFDocument, fonts: Uint8Array[]): Promise<Face> {
  const pdf = await Promise.all(fonts.map((b) => doc.embedFont(b, { subset: true })));
  const has = fonts.map((b) => {
    const f = (fontkit as unknown as { create(b: Uint8Array): { hasGlyphForCodePoint(cp: number): boolean } }).create(b);
    return (cp: number) => cp === 32 || f.hasGlyphForCodePoint(cp);
  });
  return { pdf, has };
}

export async function buildInvoicePdf(data: InvoiceData, fonts: FontBytes, now = new Date()): Promise<Uint8Array> {
  const totals = computeTotals({ items: data.items, decimals: data.currency.decimals, discountType: data.discountType, discount: data.discount, taxPct: data.taxPct });
  if (totals.problems.length) throw new Error(totals.problems[0]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const reg = new Writer(await face(doc, fonts.regular));
  const bold = new Writer(await face(doc, fonts.bold));
  const [W, H] = data.paper === 'Letter' ? [612, 792] : [595.28, 841.89];
  const M = 54;
  const money = (n: number) => formatMoney(n, data.currency);
  const pages: PDFPage[] = [];
  const newPage = () => { const p = doc.addPage([W, H]); pages.push(p); return p; };
  let page = newPage();
  let y = H - M;

  // Header: logo or name on the left, INVOICE and the numbers on the right.
  let leftY = y;
  if (data.logo) {
    const img = data.logo.type === 'png' ? await doc.embedPng(data.logo.bytes) : await doc.embedJpg(data.logo.bytes);
    const s = Math.min(150 / img.width, 56 / img.height, 1);
    const w = img.width * s; const h = img.height * s;
    page.drawImage(img, { x: M, y: leftY - h, width: w, height: h });
    leftY -= h + 16;
  }
  bold.draw(page, data.fromName, M, leftY - 12, 12.5);
  leftY -= 30;
  for (const l of reg.wrap(data.fromDetails, 9.5, 250)) { if (l) reg.draw(page, l, M, leftY, 9.5, MUTED); leftY -= 13.5; }

  bold.right(page, 'INVOICE', W - M, y - 22, 24);
  let ry = y - 48;
  const meta: [string, string][] = [['Invoice no.', data.number], ['Issued', prettyDate(data.issueDate)]];
  if (data.dueDate.trim()) meta.push(['Due', prettyDate(data.dueDate)]);
  for (const [k, v] of meta) {
    reg.draw(page, k, W - M - 210, ry, 9.5, MUTED);
    bold.right(page, v, W - M, ry, 10);
    ry -= 16;
  }
  y = Math.min(leftY, ry) - 14;
  page.drawRectangle({ x: M, y, width: W - 2 * M, height: 1.5, color: ACCENT });
  y -= 26;

  // Bill to.
  reg.draw(page, 'BILL TO', M, y, 8.5, MUTED);
  y -= 17;
  bold.draw(page, data.toName, M, y, 11.5);
  y -= 15;
  for (const l of reg.wrap(data.toDetails, 9.5, 300)) { if (l) reg.draw(page, l, M, y, 9.5, MUTED); y -= 13.5; }
  y -= 18;

  // Line items table.
  const colAmount = W - M - 8;
  const colPrice = colAmount - 96;
  const colQty = colPrice - 92;
  const descW = colQty - 46 - (M + 8);
  const tableHead = () => {
    page.drawRectangle({ x: M, y: y - 8, width: W - 2 * M, height: 24, color: BAND });
    reg.draw(page, 'DESCRIPTION', M + 8, y, 8.5, MUTED);
    reg.right(page, 'QTY', colQty, y, 8.5, MUTED);
    reg.right(page, 'UNIT PRICE', colPrice, y, 8.5, MUTED);
    reg.right(page, 'AMOUNT', colAmount, y, 8.5, MUTED);
    y -= 30;
  };
  const room = (need: number) => {
    if (y - need >= M + 40) return false;
    page = newPage(); y = H - M; return true;
  };
  tableHead();
  for (const line of totals.lines) {
    const desc = reg.wrap(line.description || 'Item', 10, descW);
    const need = desc.length * 14 + 12;
    if (room(need)) tableHead();
    reg.draw(page, desc[0], M + 8, y, 10);
    reg.right(page, formatQty(line.qtyMilli), colQty, y, 10);
    reg.right(page, money(line.unitMinor), colPrice, y, 10);
    reg.right(page, money(line.amountMinor), colAmount, y, 10);
    for (let i = 1; i < desc.length; i++) reg.draw(page, desc[i], M + 8, y - 14 * i, 10);
    y -= desc.length * 14 - 14 + 12;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: RULE });
    y -= 18;
  }

  // Totals, right aligned.
  const rows: [string, string][] = [['Subtotal', money(totals.subtotal)]];
  if (totals.discount > 0) rows.push([data.discountType === 'percent' ? `Discount (${data.discount.trim()}%)` : 'Discount', `-${money(totals.discount)}`]);
  const taxName = data.taxLabel.trim() || 'Tax';
  if (totals.tax > 0 || (data.taxPct.trim() && Number(data.taxPct) > 0)) rows.push([`${taxName} (${data.taxPct.trim()}%)`, money(totals.tax)]);
  room(rows.length * 18 + 50);
  const tx = W - M - 230;
  y -= 4;
  for (const [k, v] of rows) { reg.draw(page, k, tx, y, 10, MUTED); reg.right(page, v, colAmount, y, 10); y -= 18; }
  page.drawLine({ start: { x: tx, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 1.2, color: INK });
  y -= 14;
  bold.draw(page, 'Total due', tx, y, 13);
  bold.right(page, `${money(totals.total)}`, colAmount, y, 15);
  reg.right(page, data.currency.code, colAmount, y - 15, 8.5, MUTED);
  y -= 46;

  // Notes and payment details.
  if (data.notes.trim()) {
    const lines = reg.wrap(data.notes.trim(), 9.5, W - 2 * M);
    room(Math.min(lines.length, 6) * 13.5 + 24);
    reg.draw(page, 'NOTES', M, y, 8.5, MUTED);
    y -= 16;
    for (const l of lines) { room(13.5); reg.draw(page, l, M, y, 9.5); y -= 13.5; }
  }

  // Footer on every page.
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: M - 6 }, end: { x: W - M, y: M - 6 }, thickness: 0.6, color: RULE });
    reg.draw(p, `${data.fromName}  ·  Invoice ${data.number}`, M, M - 20, 8, MUTED);
    reg.right(p, `Page ${i + 1} of ${pages.length}`, W - M, M - 20, 8, MUTED);
  });

  doc.setTitle(`Invoice ${data.number}`);
  doc.setAuthor(data.fromName);
  doc.setSubject(`Invoice ${data.number} for ${data.toName}`);
  doc.setCreator('HelpyTools invoice generator');
  doc.setProducer('HelpyTools (pdf-lib)');
  doc.setCreationDate(now);
  doc.setModificationDate(now);
  return doc.save();
}
