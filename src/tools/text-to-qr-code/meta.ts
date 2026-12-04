import type { ToolMeta } from '../../kit/types';

/** Preset of QR code generator: plain text content. */
export const meta: ToolMeta = {
  slug: 'text-to-qr-code',
  added: '2026-12-04',
  name: 'Text to QR code',
  category: 'dev',
  base: 'qr-code-generator',
  preset: { mode: 'text' },
  summary: 'Put any plain text into a QR code that phones show when scanned, as a PNG or SVG, made in your browser.',
  keywords: ['text to qr code', 'qr code from text', 'message qr code', 'plain text qr', 'note to qr code', 'qr code generator text'],
  wave: 1,
  steps: ['Type or paste your text.', 'Pick the size, colours and error correction.', 'Download the QR code as PNG or SVG.'],
  faq: [
    { q: 'What happens when someone scans it?', a: 'The scanning app shows the text itself. The code holds only your text, so nothing is fetched from the internet.' },
    { q: 'How much text fits?', a: 'At most 2,953 bytes at error correction level L, and less at higher levels. Shorter text makes a less dense code that is easier to scan.' },
    { q: 'Do emoji and accents work?', a: 'Yes, text is encoded as UTF-8. Characters outside basic ASCII take more than one byte each, so they use up the space faster.' },
  ],
};
