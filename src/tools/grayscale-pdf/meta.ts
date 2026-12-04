import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'grayscale-pdf',
  added: '2026-12-04',
  name: 'Grayscale PDF',
  category: 'pdf',
  summary: 'Convert a colour PDF to black and white grey, keeping text selectable, or rasterise every page to grey at the dpi you pick.',
  keywords: ['grayscale', 'greyscale', 'black and white', 'remove colour', 'remove color', 'monochrome', 'print', 'save ink', 'b&w'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 2,
  engine: { name: 'MuPDF', approxMB: 10.4 },
  steps: ['Download the MuPDF engine once, then drop one or more PDFs.', 'Keep text (recommended) or rasterise pages at a dpi.', 'Press Convert to grayscale and download.'],
  faq: [
    { q: 'Does the text stay selectable?', a: 'Yes, with Keep text. Every page is redrawn with grey instead of colour, so text stays text and you can still search and copy it. Rasterise pages turns each page into an image instead.' },
    { q: 'What changes besides colour?', a: 'With Keep text the PDF is rebuilt page by page. Links and the title and author are kept. Bookmarks, form fields and comments are not kept as separate items: comments and filled fields are drawn onto the page. Gradients become grey images.' },
    { q: 'How are colours turned into grey?', a: 'With the usual luma weights: 29.9% red, 58.7% green and 11.4% blue. So a strong red becomes a darker grey than a strong green.' },
  ],
};
