import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'organize-pdf',
  added: '2026-12-02',
  name: 'Organize PDF pages',
  category: 'pdf',
  summary: 'Reorder, rotate, duplicate and delete PDF pages, or add blank ones, on a thumbnail grid that also works by keyboard.',
  keywords: ['organize', 'reorder pages', 'rearrange', 'rotate pdf', 'sort pages', 'move pages', 'duplicate page', 'insert blank page', 'arrange'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop a PDF to lay out its pages as thumbnails.', 'Drag pages into place, or focus a page and use the arrow keys. Rotate, duplicate, delete or add blank pages with the buttons under each page.', 'Press Save PDF and download the reorganised file.'],
  faq: [
    { q: 'How do I move a page with the keyboard?', a: 'Tab to the page thumbnail, then press the left or right arrow keys. Home and End move it to the start or the end. Each move is announced to screen readers.' },
    { q: 'Is rotation lossless?', a: 'Yes. Rotation sets the page rotation in the PDF, so nothing is re-rendered and text stays selectable.' },
    { q: 'How big a PDF can it handle?', a: 'Thumbnails render only as they scroll into view, so PDFs with hundreds of pages stay responsive. The final file is built in a background worker.' },
  ],
};
