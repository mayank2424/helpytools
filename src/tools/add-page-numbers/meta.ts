import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'add-page-numbers',
  added: '2026-12-02',
  name: 'Add page numbers to PDF',
  category: 'pdf',
  summary: 'Number the pages of one or many PDFs, with formats like "Page 1 of 9", six positions, a start number and an option to skip the cover.',
  keywords: ['page numbers', 'number pages', 'paginate', 'pagination', 'page x of y', 'bates', 'footer number', 'folio'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop one or more PDFs.', 'Choose the format, position, size and the first number. Tick Skip the first page for a cover.', 'Press Add page numbers and download the numbered PDFs.'],
  faq: [
    { q: 'What does Skip the first page do?', a: 'The first page gets no number, and numbering starts on page 2 with your start number. The total in "of 9" counts only the numbered pages.' },
    { q: 'Does it work with rotated or landscape pages?', a: 'Yes. Numbers are placed on the page as you see it, so a rotated page gets its number upright at the chosen edge.' },
    { q: 'Which characters can I use?', a: 'The numbers use Helvetica, a font every PDF reader has, which covers Western European letters. Other characters are replaced with a question mark.' },
  ],
};
