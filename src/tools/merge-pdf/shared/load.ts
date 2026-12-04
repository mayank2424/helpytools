/** Worker-side pdf-lib helpers: load with plain error messages, page boxes, safe text. */
import type { PDFDocument, PDFPage, PDFFont } from 'pdf-lib';
import { msg, looksLikePdf } from './errors';
import { normRotation, type Box } from './geometry';

export type PdfLib = typeof import('pdf-lib');
let libP: Promise<PdfLib> | null = null;
export const pdfLib = () => (libP ||= import('pdf-lib'));

export async function loadPdf(bytes: ArrayBuffer | Uint8Array, name: string): Promise<PDFDocument> {
  const { PDFDocument } = await pdfLib();
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!looksLikePdf(u8)) throw new Error(msg.corrupt(name));
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(u8, { updateMetadata: false });
  } catch (e) {
    const n = (e as Error)?.name || '';
    if (n === 'EncryptedPDFError' || /encrypt/i.test((e as Error)?.message || '')) throw new Error(msg.locked(name));
    throw new Error(msg.corrupt(name));
  }
  if (doc.getPageCount() < 1) throw new Error(msg.corrupt(name));
  return doc;
}

export async function newPdf(): Promise<PDFDocument> {
  const { PDFDocument } = await pdfLib();
  const d = await PDFDocument.create({ updateMetadata: false });
  d.setProducer('helpytools.site');
  d.setCreationDate(new Date());
  d.setModificationDate(new Date());
  return d;
}

export async function savePdf(doc: PDFDocument): Promise<Uint8Array> {
  return await doc.save({ useObjectStreams: true });
}

/** The visible box of a page (crop box, falling back to the media box) and its rotation. */
export function pageBox(page: PDFPage): { box: Box; rot: number } {
  const c = page.getCropBox();
  return { box: { x: c.x, y: c.y, width: c.width, height: c.height }, rot: normRotation(page.getRotation().angle) };
}

/** Keep only characters a standard font can draw (WinAnsi). Others become "?". */
export function winAnsi(text: string, font: PDFFont): string {
  let out = '';
  for (const ch of text.replace(/[\r\n\t]+/g, ' ')) {
    try { font.encodeText(ch); out += ch; } catch { out += '?'; }
  }
  return out;
}

export const toU8 = (b: ArrayBuffer | Uint8Array) => (b instanceof Uint8Array ? b : new Uint8Array(b));

/** Bytes ready to post back from a worker (a standalone ArrayBuffer, so it can be transferred). */
export function outBuffer(u8: Uint8Array): ArrayBuffer {
  return (u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength ? u8.buffer : u8.slice().buffer) as ArrayBuffer;
}

/** Hex colour "#rrggbb" to 0..1 components. */
export function hexColor(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
