import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'qr-code-generator',
  added: '2026-12-02',
  name: 'QR code generator',
  category: 'dev',
  summary: 'Make a QR code from any text or web address, set size, error correction and colours, and download it as PNG or SVG.',
  keywords: ['qr code generator', 'qr generator', 'make qr code', 'create qr code', 'url to qr', 'qr code png', 'qr code svg', 'free qr code', 'no tracking qr', 'link qr code'],
  outputs: ['image/png', 'image/svg+xml'],
  wave: 1,
  steps: [
    'Type text or paste a web address.',
    'Pick the size, error correction level, margin and colours. A warning shows if the colours could be hard to scan.',
    'Download the code as PNG for documents or SVG for print and design tools.',
  ],
  faq: [
    { q: 'Do these QR codes expire or track scans?', a: 'No. The code contains your text or address directly, so it works forever and nobody sees who scans it. There is no redirect service in between.' },
    { q: 'Which error correction level should I use?', a: 'Higher levels survive more damage: L restores about 7% of the code, M about 15%, Q about 25% and H about 30%. Higher levels need more modules, so use M for screens and Q or H for print or when you add a logo on top.' },
    { q: 'How much text fits?', a: 'A QR code holds at most 2,953 bytes at level L, and less at higher levels. Long text makes dense codes that are harder to scan, so keep it short when you can.' },
  ],
};
