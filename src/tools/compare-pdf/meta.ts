import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'compare-pdf',
  added: '2026-12-02',
  name: 'Compare PDFs',
  category: 'pdf',
  summary: 'See what changed between two versions of a PDF, page by page, with added and removed words highlighted.',
  keywords: ['compare', 'diff', 'difference', 'changes', 'redline', 'versions', 'track changes', 'what changed'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['text/plain'],
  wave: 1,
  steps: ['Drop the old version first, then the new one (or drop both and swap them).', 'Press Compare.', 'Read the changes page by page, or download the report as a text file.'],
  faq: [
    { q: 'Does it compare images and layout?', a: 'No. It compares the text on each page. A change in a picture, a colour or the position of text is not reported.' },
    { q: 'What if pages were added in the middle?', a: 'Pages are matched by number, so an inserted page makes the following pages show as changed. The summary still lists every added and removed word.' },
    { q: 'Can it compare scanned PDFs?', a: 'Only if they have a text layer. Run scans through OCR PDF first.' },
  ],
};
