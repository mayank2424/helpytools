import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'pdf-to-jpg',
  added: '2026-12-02',
  name: 'PDF to JPG',
  category: 'pdf',
  summary: 'Turn PDF pages into JPG or PNG images at the resolution you pick, for all pages or just the ones you select.',
  keywords: ['pdf to jpg', 'pdf to png', 'pdf to image', 'convert pdf', 'render pages', 'rasterize', 'export pages', 'screenshot pdf', 'dpi'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['image/jpeg', 'image/png'],
  wave: 1,
  steps: ['Drop a PDF.', 'Pick JPG or PNG, the resolution (150 DPI suits screens, 300 DPI suits print) and which pages.', 'Press Convert and download the images, or all of them as a zip.'],
  faq: [
    { q: 'Which resolution should I choose?', a: '150 DPI is sharp on screens and keeps files small. 300 DPI is the usual choice for printing. 72 DPI matches the PDF page size in points.' },
    { q: 'JPG or PNG?', a: 'JPG is smaller and suits pages with photos. PNG is lossless, so text and line art stay perfectly crisp, but files are larger.' },
    { q: 'Is there a size limit?', a: 'Very large pages at high DPI are scaled down to stay within what browsers can draw (about 16 million pixels per image, the Safari limit). The page tells you when that happens.' },
  ],
};
