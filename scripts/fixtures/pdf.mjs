// Generates the PDF batch fixtures in tests/fixtures/pdf. Run: node scripts/fixtures/pdf.mjs
// Uses pdf-lib for building PDFs, mupdf (Node build) for encryption and rasterising, ffmpeg for sample images.
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import * as mupdf from 'mupdf';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'pdf');
mkdirSync(OUT, { recursive: true });
const save = (name, bytes) => { writeFileSync(join(OUT, name), bytes); console.log(name, bytes.length); };
const FIXED_DATE = new Date('2026-01-15T10:00:00Z');

async function textPdf(pages, opts = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle(opts.title || 'fnrow fixture');
  doc.setAuthor('fnrow tests');
  doc.setCreationDate(FIXED_DATE);
  doc.setModificationDate(FIXED_DATE);
  pages.forEach((p, i) => {
    const size = p.size || [612, 792];
    const page = doc.addPage(size);
    page.drawText(p.title, { x: 72, y: size[1] - 120, size: 36, font: bold });
    let y = size[1] - 170;
    for (const para of p.paras || []) {
      for (const line of para) { page.drawText(line, { x: 72, y, size: 12, font }); y -= 16; }
      y -= 14;
    }
    if (p.rotate) page.setRotation(degrees(p.rotate));
    if (opts.footer !== false) page.drawText(`fixture page ${i + 1}`, { x: 72, y: 40, size: 9, font, color: rgb(0.4, 0.4, 0.4) });
  });
  return doc;
}

// 9 pages, "Page N" titles. Page 1 has two paragraphs for text extraction, page 2 has a secret to redact.
const multi = await textPdf(Array.from({ length: 9 }, (_, i) => ({
  title: `Page ${i + 1}`,
  paras: i === 0 ? [
    ['The first paragraph talks about ledgers and paper.', 'It wraps onto a second line here.'],
    ['A second paragraph starts after a gap.'],
  ] : i === 1 ? [['Account number 4111 2222 3333 4444', 'Codename FALCONRIDGE stays private.']] : [[`Body text for page ${i + 1}.`]],
})), { title: 'Nine pages' });
save('multi.pdf', await multi.save());

const short = await textPdf(['Alpha 1', 'Alpha 2', 'Alpha 3'].map((t) => ({ title: t, size: [595, 842] })), { title: 'Alpha' });
save('short.pdf', await short.save());

// A rotated page and a landscape page, for organize, crop, stamping.
const mixed = await textPdf([
  { title: 'Upright' },
  { title: 'Turned', rotate: 90 },
  { title: 'Wide', size: [842, 595] },
], { title: 'Mixed' });
save('mixed.pdf', await mixed.save());

// AcroForm.
{
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  const form = doc.getForm();
  page.drawText('Sign-up form', { x: 72, y: 720, size: 24, font });
  page.drawText('Full name', { x: 72, y: 670, size: 11, font });
  const name = form.createTextField('full_name'); name.addToPage(page, { x: 72, y: 640, width: 300, height: 24 });
  page.drawText('Email', { x: 72, y: 610, size: 11, font });
  const email = form.createTextField('email'); email.addToPage(page, { x: 72, y: 580, width: 300, height: 24 });
  const agree = form.createCheckBox('agree'); agree.addToPage(page, { x: 72, y: 540, width: 18, height: 18 });
  page.drawText('I agree', { x: 100, y: 544, size: 11, font });
  const plan = form.createRadioGroup('plan');
  plan.addOptionToPage('basic', page, { x: 72, y: 500, width: 16, height: 16 });
  plan.addOptionToPage('pro', page, { x: 172, y: 500, width: 16, height: 16 });
  page.drawText('Basic', { x: 94, y: 503, size: 11, font });
  page.drawText('Pro', { x: 194, y: 503, size: 11, font });
  const country = form.createDropdown('country'); country.addOptions(['India', 'Canada', 'Japan']); country.select('Canada');
  country.addToPage(page, { x: 72, y: 450, width: 200, height: 24 });
  const notes = form.createTextField('notes'); notes.enableMultiline(); notes.addToPage(page, { x: 72, y: 340, width: 300, height: 90 });
  doc.setTitle('Form fixture');
  save('form.pdf', await doc.save());
}

// Two versions for compare.
const ca = await textPdf([
  { title: 'Report', paras: [['Revenue grew by ten percent this year.', 'Costs stayed flat.']] },
  { title: 'Appendix', paras: [['Nothing changes on this page.']] },
], { title: 'A' });
save('compare-a.pdf', await ca.save());
const cb = await textPdf([
  { title: 'Report', paras: [['Revenue grew by twelve percent this year.', 'Costs stayed flat.', 'Hiring doubled.']] },
  { title: 'Appendix', paras: [['Nothing changes on this page.']] },
], { title: 'B' });
save('compare-b.pdf', await cb.save());

// 300 small pages for the large file check.
{
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 300; i++) { const p = doc.addPage([300, 400]); p.drawText(`Big ${i}`, { x: 40, y: 200, size: 28, font }); }
  save('big.pdf', await doc.save({ useObjectStreams: true }));
}

// Sample images with ffmpeg: a colourful test card (jpg, png, webp) and a signature-like PNG.
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
ff(['-f', 'lavfi', '-i', 'testsrc2=size=640x480', '-frames:v', '1', '-q:v', '4', join(OUT, 'photo.jpg')]);
ff(['-f', 'lavfi', '-i', 'testsrc=size=400x600', '-frames:v', '1', join(OUT, 'tall.png')]);
ff(['-f', 'lavfi', '-i', 'smptebars=size=600x300', '-frames:v', '1', join(OUT, '.wide.png')]);
{
  // ffmpeg here has no WebP encoder, so decode the PNG with mupdf and encode WebP with @jsquash/webp.
  const pix = new mupdf.Image(readFileSync(join(OUT, '.wide.png'))).toPixmap();
  const w = pix.getWidth(), h = pix.getHeight(), n = pix.getNumberOfComponents() + (pix.getAlpha() ? 1 : 0);
  const src = pix.getPixels();
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0, j = 0; i < w * h; i++, j += n) { rgba[i * 4] = src[j]; rgba[i * 4 + 1] = src[j + 1]; rgba[i * 4 + 2] = src[j + 2]; rgba[i * 4 + 3] = 255; }
  const root = join(process.cwd(), 'node_modules', '@jsquash', 'webp');
  const enc = await import(join(root, 'encode.js'));
  await enc.init(await WebAssembly.compile(readFileSync(join(root, 'codec', 'enc', 'webp_enc.wasm'))));
  save('wide.webp', Buffer.from(await enc.default({ data: rgba, width: w, height: h, colorSpace: 'srgb' }, { quality: 80 })));
  execFileSync('rm', ['-f', join(OUT, '.wide.png')]);
}
ff(['-f', 'lavfi', '-i', 'color=c=white:size=300x100', '-vf', "drawbox=x=20:y=60:w=260:h=6:color=black:t=fill,drawbox=x=40:y=20:w=8:h=50:color=navy:t=fill", '-frames:v', '1', join(OUT, 'signature.png')]);
console.log('images done');

// Colourful PDF (vector colours plus an RGB image) for grayscale and compress.
{
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([612, 792]);
  page.drawRectangle({ x: 60, y: 600, width: 200, height: 120, color: rgb(0.9, 0.1, 0.1) });
  page.drawRectangle({ x: 300, y: 600, width: 200, height: 120, color: rgb(0.1, 0.6, 0.2), borderColor: rgb(0, 0, 1), borderWidth: 4 });
  page.drawText('Colour text', { x: 60, y: 540, size: 32, font, color: rgb(0.1, 0.2, 0.9) });
  // A big PNG photo (Flate) so compression has something to shrink.
  ff(['-f', 'lavfi', '-i', 'testsrc2=size=1800x1350', '-frames:v', '1', join(OUT, '.big-photo.png')]);
  const img = await doc.embedPng(readFileSync(join(OUT, '.big-photo.png')));
  page.drawImage(img, { x: 60, y: 120, width: 480, height: 360 });
  doc.setTitle('Colourful');
  save('colorful.pdf', await doc.save());
  execFileSync('rm', ['-f', join(OUT, '.big-photo.png')]);
}

// Encrypted copy of short.pdf (AES-256, user password "opensesame") via mupdf.
{
  const d = new mupdf.PDFDocument(readFileSync(join(OUT, 'short.pdf')));
  const buf = d.saveToBuffer('encrypt=aes-256,user-password=opensesame,owner-password=ownersecret,garbage');
  save('locked.pdf', buf.asUint8Array());
}
// Owner-password only: opens without a password, but has restrictions.
{
  const d = new mupdf.PDFDocument(readFileSync(join(OUT, 'short.pdf')));
  const buf = d.saveToBuffer('encrypt=aes-128,owner-password=ownersecret,permissions=-3904,garbage');
  save('restricted.pdf', buf.asUint8Array());
}

// Image-only scanned page: rasterise a text page with mupdf, then wrap the JPEG in a fresh PDF.
{
  const src = await PDFDocument.create();
  const font = await src.embedFont(StandardFonts.Helvetica);
  const p = src.addPage([612, 792]);
  p.drawText('Scanned Invoice', { x: 72, y: 680, size: 34, font });
  p.drawText('The quick brown fox jumps over the lazy dog.', { x: 72, y: 620, size: 20, font });
  p.drawText('Total due 420 dollars', { x: 72, y: 580, size: 20, font });
  const md = new mupdf.PDFDocument(await src.save());
  const pix = md.loadPage(0).toPixmap(mupdf.Matrix.scale(200 / 72, 200 / 72), mupdf.ColorSpace.DeviceGray, false);
  const jpg = pix.asJPEG(70);
  const doc = await PDFDocument.create();
  const img = await doc.embedJpg(jpg);
  const page = doc.addPage([612, 792]);
  page.drawImage(img, { x: 0, y: 0, width: 612, height: 792 });
  save('scan.pdf', await doc.save());
}

// Not a PDF, and a corrupt PDF.
const junk = Buffer.alloc(4096);
for (let i = 0; i < junk.length; i++) junk[i] = (i * 2654435761) >>> 24;
save('corrupt.pdf', junk);
save('notes.txt', Buffer.from('This is not a PDF.\n'));
console.log('done');
