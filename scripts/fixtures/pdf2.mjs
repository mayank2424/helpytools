// Generates the pdf2 batch fixtures in tests/fixtures/pdf2. Run: node scripts/fixtures/pdf2.mjs
// pdf-lib builds the PDFs, mupdf (Node build) encrypts, rasterises and adds a shading, ffmpeg makes sample images.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as mupdf from 'mupdf';
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'pdf2');
mkdirSync(OUT, { recursive: true });
const save = (name, bytes) => { writeFileSync(join(OUT, name), bytes); console.log(name, bytes.length); };
const FIXED_DATE = new Date('2026-01-15T10:00:00Z');
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);

// report.pdf: 3 pages of coloured text with secrets to redact, a red box and a blue link.
{
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle('Quarterly report');
  doc.setAuthor('Jane Tester');
  doc.setCreationDate(FIXED_DATE);
  doc.setModificationDate(FIXED_DATE);
  const pages = [
    ['Quarterly report', 'Codename FALCONRIDGE starts in May.', 'Account 4111 2222 3333 4444 is on file.', 'Contact jane@example.com for details.'],
    ['Appendix', 'Nothing secret on this page.', 'Revenue grew by ten percent.'],
    ['Notes', 'Remember: falconridge is lower case here.', 'The end.'],
  ];
  pages.forEach((lines, i) => {
    const page = doc.addPage([612, 792]);
    page.drawRectangle({ x: 60, y: 690, width: 492, height: 50, color: rgb(0.85, 0.15, 0.1) });
    page.drawText(lines[0], { x: 72, y: 705, size: 28, font: bold, color: rgb(1, 1, 1) });
    lines.slice(1).forEach((l, j) => page.drawText(l, { x: 72, y: 640 - j * 24, size: 14, font, color: rgb(0.1, 0.2, 0.75) }));
    page.drawText(`Page ${i + 1} of 3`, { x: 72, y: 40, size: 9, font, color: rgb(0.2, 0.55, 0.2) });
  });
  save('report.pdf', await doc.save());
}

// photos.pdf: a large lossless photo-like PNG and a high quality JPEG, so compression has something to shrink.
{
  ff(['-f', 'lavfi', '-i', 'testsrc2=size=1600x1200', '-frames:v', '1', join(OUT, '.p.png')]);
  ff(['-f', 'lavfi', '-i', 'mandelbrot=size=1200x900', '-frames:v', '1', '-q:v', '1', join(OUT, '.p.jpg')]);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const png = await doc.embedPng(readFileSync(join(OUT, '.p.png')));
  const jpg = await doc.embedJpg(readFileSync(join(OUT, '.p.jpg')));
  const p1 = doc.addPage([612, 792]);
  p1.drawText('Photo page one', { x: 72, y: 720, size: 24, font });
  p1.drawImage(png, { x: 66, y: 200, width: 480, height: 360 });
  const p2 = doc.addPage([612, 792]);
  p2.drawText('Photo page two', { x: 72, y: 720, size: 24, font });
  p2.drawImage(jpg, { x: 66, y: 200, width: 480, height: 360 });
  doc.setTitle('Photos');
  save('photos.pdf', await doc.save());
  rmSync(join(OUT, '.p.png')); rmSync(join(OUT, '.p.jpg'));
}

// tiny.pdf: one line of text, already as small as it gets.
{
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([300, 200]).drawText('Tiny', { x: 20, y: 100, size: 20, font });
  save('tiny.pdf', await doc.save({ useObjectStreams: true }));
}

// gradient.pdf: a colour axial shading plus coloured text, built with mupdf (pdf-lib cannot draw shadings).
{
  const doc = new mupdf.PDFDocument();
  const font = doc.addSimpleFont(new mupdf.Font('Helvetica'));
  const shading = doc.addObject({ ShadingType: 2, ColorSpace: doc.newName('DeviceRGB'), Coords: [72, 0, 540, 0], Extend: [true, true],
    Function: { FunctionType: 2, Domain: [0, 1], C0: [1, 0, 0], C1: [0, 0, 1], N: 1 } });
  const resources = { Font: { F1: font }, Shading: { Sh0: shading } };
  const contents = 'q 72 400 468 200 re W n /Sh0 sh Q BT /F1 30 Tf 0 0.6 0 rg 72 300 Td (Gradient page) Tj ET';
  const page = doc.addPage([0, 0, 612, 792], 0, resources, contents);
  doc.insertPage(-1, page);
  save('gradient.pdf', doc.saveToBuffer('compress').asUint8Array());
}

// locked.pdf: report.pdf with an open password and limits (no printing, no copying). owner-only.pdf: limits but no open password.
{
  const base = readFileSync(join(OUT, 'report.pdf'));
  const locked = new mupdf.PDFDocument(base).saveToBuffer('encrypt=aes-256,user-password=opensesame,owner-password=ownersecret,permissions=-3904,garbage');
  save('locked.pdf', locked.asUint8Array());
  const restricted = new mupdf.PDFDocument(base).saveToBuffer('encrypt=aes-128,owner-password=ownersecret,permissions=-3904,garbage');
  save('owner-only.pdf', restricted.asUint8Array());
}

// scan.pdf: two image-only pages (a text page rasterised to a grey JPEG at 200 dpi), nothing selectable.
{
  const src = await PDFDocument.create();
  const font = await src.embedFont(StandardFonts.Helvetica);
  const p1 = src.addPage([612, 792]);
  p1.drawText('Scanned Invoice', { x: 72, y: 680, size: 34, font });
  p1.drawText('The quick brown fox jumps over the lazy dog.', { x: 72, y: 620, size: 20, font });
  p1.drawText('Total due 420 dollars', { x: 72, y: 580, size: 20, font });
  const p2 = src.addPage([612, 792]);
  p2.drawText('Second page', { x: 72, y: 680, size: 34, font });
  p2.drawText('Thank you for your business.', { x: 72, y: 620, size: 20, font });
  const md = new mupdf.PDFDocument(await src.save());
  const doc = await PDFDocument.create();
  for (let i = 0; i < 2; i++) {
    const pix = md.loadPage(i).toPixmap(mupdf.Matrix.scale(200 / 72, 200 / 72), mupdf.ColorSpace.DeviceGray, false);
    const img = await doc.embedJpg(pix.asJPEG(70));
    doc.addPage([612, 792]).drawImage(img, { x: 0, y: 0, width: 612, height: 792 });
  }
  save('scan.pdf', await doc.save());
}

// A corrupt PDF (random bytes) and a text file with the wrong type.
const junk = Buffer.alloc(4096);
for (let i = 0; i < junk.length; i++) junk[i] = (i * 2654435761) >>> 24;
save('corrupt.pdf', junk);
save('notes.txt', Buffer.from('This is not a PDF.\n'));
console.log('done');
