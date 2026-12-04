/** Worker-side: draw upright text or images at visual positions on any page, whatever its /Rotate and crop box. */
import type { PDFPage, PDFFont, PDFImage, Color } from 'pdf-lib';
import { pdfLib, pageBox } from './load';
import { anchorText, toPage, visualSize, type Anchor } from './geometry';

export async function drawAnchoredText(page: PDFPage, text: string, o: { anchor: Anchor; font: PDFFont; size: number; margin: number; color: Color; opacity?: number }) {
  const { degrees } = await pdfLib();
  const { box, rot } = pageBox(page);
  const [W, H] = visualSize(box.width, box.height, rot);
  const tw = o.font.widthOfTextAtSize(text, o.size);
  const [vx, vy] = anchorText(o.anchor, W, H, tw, o.size, o.margin);
  const [x, y] = toPage(rot, box, vx, vy);
  page.drawText(text, { x, y, size: o.size, font: o.font, color: o.color, rotate: degrees(rot), opacity: o.opacity ?? 1 });
}

/** Text drawn at a visual point (baseline start), rotated by `angle` degrees counter-clockwise as the reader sees it. */
export async function drawTextAt(page: PDFPage, text: string, vx: number, vy: number, o: { font: PDFFont; size: number; color: Color; opacity?: number; angle?: number }) {
  const { degrees } = await pdfLib();
  const { box, rot } = pageBox(page);
  const [x, y] = toPage(rot, box, vx, vy);
  page.drawText(text, { x, y, size: o.size, font: o.font, color: o.color, rotate: degrees(rot + (o.angle || 0)), opacity: o.opacity ?? 1 });
}

/** Image whose visual bottom-left corner is at (vx, vy), visual size w by h, optional extra angle around that corner. */
export async function drawImageAt(page: PDFPage, img: PDFImage, vx: number, vy: number, w: number, h: number, o: { opacity?: number; angle?: number } = {}) {
  const { degrees } = await pdfLib();
  const { box, rot } = pageBox(page);
  const [x, y] = toPage(rot, box, vx, vy);
  page.drawImage(img, { x, y, width: w, height: h, rotate: degrees(rot + (o.angle || 0)), opacity: o.opacity ?? 1 });
}

/** Visual width and height of a page. */
export function visualPageSize(page: PDFPage): [number, number] {
  const { box, rot } = pageBox(page);
  return visualSize(box.width, box.height, rot);
}
