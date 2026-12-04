import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'qr-code-reader',
  added: '2026-12-02',
  name: 'QR code and barcode reader',
  category: 'dev',
  summary: 'Read QR codes and barcodes (EAN, UPC, Code 128, Data Matrix and more) from an image or your camera, right in the browser.',
  keywords: ['qr code reader', 'qr scanner', 'scan qr code', 'read qr code from image', 'barcode reader', 'barcode scanner', 'decode qr', 'ean 13', 'upc', 'code 128', 'data matrix', 'scan from screenshot'],
  accepts: ['image/*'],
  wave: 1,
  engine: { name: 'ZXing barcode reader', approxMB: 0.9 },
  browsers: { needs: 'getUserMedia', note: 'Camera scanning needs camera permission and a secure page. Reading from an image file works in every current browser.' },
  steps: [
    'Drop a photo or screenshot of the code, paste one, or press Use camera.',
    'The reader finds every QR code and barcode in the image and marks where each one is.',
    'Copy the decoded text. Web addresses are shown as text so you can check them before opening.',
  ],
  faq: [
    { q: 'Which codes can it read?', a: 'QR, Micro QR, Data Matrix, Aztec, PDF417, EAN-8, EAN-13, UPC-A, UPC-E, Code 39, Code 93, Code 128, Codabar, ITF and GS1 DataBar, using the open source ZXing-C++ library compiled to WebAssembly.' },
    { q: 'Is the image or camera feed uploaded?', a: 'No. Decoding runs in a background worker in your browser. The reader itself (about 0.9 MB) downloads from HelpyTools once and is then cached.' },
    { q: 'Why is nothing found?', a: 'The code may be too small, blurred, cut off or too low in contrast. Crop closer to the code, use a sharper photo, or make sure the whole code including its quiet margin is in view.' },
  ],
};
