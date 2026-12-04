import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'pdf-n-up',
  added: '2026-12-02',
  name: 'PDF n-up and booklet',
  category: 'pdf',
  summary: 'Print several PDF pages per sheet (2, 4, 6 or 9 up) or impose a fold-and-staple booklet, ready for double-sided printing.',
  keywords: ['n-up', '2 up', '4 up', 'pages per sheet', 'booklet', 'imposition', 'saddle stitch', 'zine', 'handout', 'print layout'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop a PDF.', 'Pick a layout (2, 4, 6 or 9 pages per sheet, or booklet), the sheet size and whether to draw borders.', 'Press Make layout, download, and print. For booklets, print double-sided, flip on the short edge, then fold.'],
  faq: [
    { q: 'How do I print the booklet?', a: 'Print double-sided and choose flip on short edge. Stack the sheets in order, fold the stack in half and staple along the fold. Pages run in order when you read it.' },
    { q: 'Why are there blank pages in my booklet?', a: 'A folded booklet needs a page count divisible by 4. Blank pages fill the gap at the end.' },
    { q: 'Are pages rasterised?', a: 'No. Each page is placed as vector content, so text stays sharp and selectable.' },
  ],
};
