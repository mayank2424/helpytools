import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'pdf-header-footer',
  added: '2026-12-02',
  name: 'PDF header and footer',
  category: 'pdf',
  summary: 'Add your own header and footer text to every PDF page, with tokens for the page number, page count, date and file name.',
  keywords: ['header', 'footer', 'running head', 'add text to pdf', 'stamp', 'confidential', 'page x of y', 'date stamp', 'letterhead'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop one or more PDFs.', 'Type header and footer text for the left, centre or right. Use {page}, {total}, {date} and {file} where they should appear.', 'Press Add header and footer and download the result.'],
  faq: [
    { q: 'Which tokens can I use?', a: '{page} is the page number, {total} the number of pages, {date} today\'s date (as YYYY-MM-DD), {file} the file name without .pdf, and {title} the document title if it has one.' },
    { q: 'Can I leave the cover page clean?', a: 'Yes. Tick Skip the first page. Page numbering then starts on page 2.' },
    { q: 'Which characters can I use?', a: 'Text uses Helvetica, which every PDF reader has and which covers Western European letters. Other characters are replaced with a question mark.' },
  ],
};
