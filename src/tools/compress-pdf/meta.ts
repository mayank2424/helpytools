import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'compress-pdf',
  added: '2026-12-04',
  name: 'Compress PDF',
  category: 'pdf',
  summary: 'Shrink PDFs by re-encoding the photos inside them, with Light, Balanced or Strong presets or a target size, and see before and after.',
  keywords: ['compress', 'shrink', 'reduce size', 'make smaller', 'optimize', 'email size', 'pdf too big', 'downsample', 'file size'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 2,
  engine: { name: 'MuPDF', approxMB: 10.4 },
  steps: ['Download the MuPDF engine once, then drop one or more PDFs.', 'Choose Light, Balanced or Strong, or type a target size in MB.', 'Press Compress PDF, compare before and after, and download.'],
  faq: [
    { q: 'What gets smaller?', a: 'Photos and other colour or grey images are re-encoded as JPEG at the chosen quality and scaled down when they are sharper than the preset needs. Unused objects are removed and streams are deflated. Text, fonts and vector drawings are kept as they are, so text stays sharp and selectable.' },
    { q: 'Why did my file not get smaller?', a: 'PDFs made of text, or scans stored as 1-bit black and white images, are usually compact already. When the result would not be smaller, HelpyTools says so and gives you nothing new to download, so you never end up with a bigger file.' },
    { q: 'How does Target size work?', a: 'It tries settings from lightest to strongest and keeps the lightest one that fits under your size. If even the strongest setting is too big, you get the smallest result and a note saying the target was missed.' },
    { q: 'Is anything uploaded?', a: 'No. MuPDF runs in your browser as WebAssembly, and your files never leave your device.' },
  ],
};
