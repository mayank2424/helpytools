import { expose } from '../../kit/worker-side';
// The standalone browser build of mammoth: no Node built-ins, works inside a worker.
import mammoth from 'mammoth/mammoth.browser.js';
import type { DocxOut } from '../word-counter/text-ui';

interface DocxIn { buf: ArrayBuffer; mode: 'html' | 'text'; keepImages: boolean }

interface MammothImage { contentType: string; readAsBase64String(): Promise<string> }
interface Mammoth {
  convertToHtml(input: { arrayBuffer: ArrayBuffer }, opts?: unknown): Promise<{ value: string; messages: { type: string; message: string }[] }>;
  extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<{ value: string; messages: { type: string; message: string }[] }>;
  images: { imgElement(fn: (img: MammothImage) => Promise<Record<string, string>>): unknown };
}

const isZip = (b: Uint8Array) => b.length > 3 && b[0] === 0x50 && b[1] === 0x4B;

expose<DocxIn, DocxOut>(async ({ buf, mode, keepImages }) => {
  if (!isZip(new Uint8Array(buf, 0, Math.min(4, buf.byteLength)))) throw new Error('not a docx');
  const m = mammoth as unknown as Mammoth;
  if (mode === 'text') {
    const r = await m.extractRawText({ arrayBuffer: buf });
    return { text: r.value.replace(/\n{3,}/g, '\n\n').trim() + '\n', messages: r.messages.map((x) => x.message), images: 0 };
  }
  let images = 0;
  const r = await m.convertToHtml({ arrayBuffer: buf }, {
    convertImage: m.images.imgElement(async (img) => {
      images++;
      if (!keepImages) return { src: '' };
      return { src: `data:${img.contentType};base64,${await img.readAsBase64String()}` };
    }),
  });
  let html = r.value;
  if (!keepImages) html = html.replace(/<img[^>]*src=""[^>]*\/?>/g, '');
  return { text: html, messages: r.messages.filter((x) => x.type !== 'info').map((x) => x.message), images };
});
