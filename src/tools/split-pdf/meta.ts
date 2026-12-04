import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'split-pdf',
  added: '2026-12-02',
  name: 'Split PDF',
  category: 'pdf',
  summary: 'Split a PDF into single pages, chunks of N pages, custom ranges like 1-3,5,8-, or parts under a size limit.',
  keywords: ['split', 'separate', 'divide', 'break apart', 'burst', 'chop', 'cut pdf', 'every page', 'file size limit', 'email attachment'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop a PDF.', 'Choose how to split it: every page, every N pages, by ranges, or by a maximum file size.', 'Press Split PDF and download the parts, one by one or together as a zip.'],
  faq: [
    { q: 'How do ranges work?', a: 'Each part separated by a comma becomes its own file. 1-3,5,8- gives three files: pages 1 to 3, page 5, and page 8 to the end.' },
    { q: 'How does splitting by size work?', a: 'Pages are added to a part until the next page would push it over your limit, then a new part starts. A single page bigger than the limit still gets its own file, since a page cannot be split.' },
    { q: 'Is anything uploaded?', a: 'No. The PDF is split by code running in this tab, in a background worker.' },
  ],
};
