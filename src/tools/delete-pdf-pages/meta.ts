import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'delete-pdf-pages',
  added: '2026-12-02',
  name: 'Delete PDF pages',
  category: 'pdf',
  summary: 'Remove unwanted pages from a PDF by clicking their thumbnails or typing ranges, and keep everything else as it was.',
  keywords: ['delete pages', 'remove pages', 'drop pages', 'cut pages', 'trim pdf', 'blank pages', 'erase page'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop a PDF to see all of its pages.', 'Click the pages to remove, or type them, for example 2,5-6.', 'Press Delete pages and download the shorter PDF.'],
  faq: [
    { q: 'Can I delete every page?', a: 'No. A PDF needs at least one page, so at least one page has to stay.' },
    { q: 'Does it touch the pages I keep?', a: 'No. The remaining pages are copied as they are, with their text, images, links and rotation.' },
  ],
};
