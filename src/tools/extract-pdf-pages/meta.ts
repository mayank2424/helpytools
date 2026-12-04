import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'extract-pdf-pages',
  added: '2026-12-02',
  name: 'Extract PDF pages',
  category: 'pdf',
  summary: 'Pick pages from a PDF by clicking their thumbnails or typing ranges like 1-3,7, and save them as a new PDF.',
  keywords: ['extract', 'pick pages', 'select pages', 'save pages', 'pull out', 'subset', 'page range', 'copy pages'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop a PDF to see all of its pages.', 'Click the pages you want, or type ranges such as 1-3,7,10-.', 'Press Extract pages and download the new PDF.'],
  faq: [
    { q: 'Does the original PDF change?', a: 'No. You get a new PDF with copies of the pages you picked. The file you dropped is only read.' },
    { q: 'What does 8- mean in a range?', a: 'Page 8 to the last page. -4 means pages 1 to 4, and commas separate parts, so 1-3,7,10- picks pages 1, 2, 3, 7 and 10 to the end.' },
    { q: 'Is the quality reduced?', a: 'No. Pages are copied as they are, text stays text and images keep their original data.' },
  ],
};
