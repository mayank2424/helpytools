import type { ToolMeta } from '../../kit/types';

/** Preset of QR code generator: URL content. */
export const meta: ToolMeta = {
  slug: 'url-to-qr-code',
  added: '2026-12-04',
  name: 'URL to QR code',
  category: 'dev',
  base: 'qr-code-generator',
  preset: { mode: 'url' },
  summary: 'Turn a link into a QR code that opens it when scanned, as a PNG or SVG, with no tracking redirect and no expiry.',
  keywords: ['url to qr code', 'link to qr code', 'website qr code', 'qr code for link', 'make a qr code for a url', 'free qr code no expiry'],
  wave: 1,
  steps: ['Paste the web address. https:// is added if you leave it out.', 'Pick the size, colours and error correction.', 'Download the QR code as PNG or SVG.'],
  faq: [
    { q: 'Will this QR code stop working later?', a: 'No. Your link is stored inside the code itself, not behind a redirect service, so it works for as long as the web page does.' },
    { q: 'Can I change the link after printing?', a: 'No, for the same reason: the address is in the pattern. If you need to change it later, point the code at a page you control.' },
    { q: 'Does it check that the address is real?', a: 'It checks that it looks like a web address (http or https with a domain). It does not visit the link.' },
  ],
};
