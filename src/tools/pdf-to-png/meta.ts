import type { ToolMeta } from '../../kit/types';

/** Preset of PDF to JPG: PNG output. */
export const meta: ToolMeta = {
  slug: 'pdf-to-png',
  added: '2026-12-04',
  name: 'PDF to PNG',
  category: 'pdf',
  base: 'pdf-to-jpg',
  preset: { format: 'png' },
  summary: 'Turn PDF pages into lossless PNG images at 72 to 300 DPI, keeping text and line art crisp, right in your browser.',
  keywords: ['pdf to png', 'convert pdf to png', 'pdf page to png', 'pdf to image lossless', 'export pdf as png', 'pdf to picture'],
  outputs: ['image/png'],
  wave: 1,
  steps: ['Drop a PDF.', 'PNG is already picked. Choose the resolution and which pages.', 'Press Convert to PNG and download the images, or all of them as a zip.'],
  faq: [
    { q: 'Why PNG instead of JPG for PDF pages?', a: 'PNG is lossless, so small text, lines and diagrams keep sharp edges with no blur or blocky artefacts. JPG files are smaller and suit pages that are mostly photos.' },
    { q: 'Is the background transparent?', a: 'No. Pages are drawn on white, the way they look in a PDF reader, so the PNG has a white background.' },
    { q: 'Why are the files large?', a: 'Lossless images of a whole page add up, especially at 300 DPI. Pick 150 DPI for screens, or switch to JPG if size matters more than crisp edges.' },
    { q: 'Is my PDF uploaded?', a: 'No. Pages are drawn by code running in this tab, and nothing leaves your device.' },
  ],
};
