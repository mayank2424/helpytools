import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'redact-pdf',
  added: '2026-12-04',
  name: 'Redact PDF',
  category: 'pdf',
  summary: 'Permanently remove names, numbers or any area from a PDF: the text under each box is deleted, not just covered, and the result is checked.',
  keywords: ['redact', 'black out', 'blackout', 'censor', 'hide text', 'remove text', 'sensitive', 'anonymize', 'privacy', 'gdpr', 'foia'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 2,
  engine: { name: 'MuPDF', approxMB: 10.4 },
  steps: ['Download the MuPDF engine once, then drop a PDF.', 'Search for text to mark every match, or drag boxes over anything else.', 'Press Redact PDF and download the cleaned copy.'],
  faq: [
    { q: 'Is the text really gone, or just covered?', a: 'Gone. The characters under each box are deleted from the page content, image pixels under it are blanked and covered drawings are removed. The file is then rewritten without the old content, and HelpyTools checks that no text is left under the boxes and that your searched words can no longer be found.' },
    { q: 'Why not just draw a black rectangle?', a: 'A drawn rectangle only hides text. Anyone can still select, copy or search the text underneath, which is how many redaction leaks happen.' },
    { q: 'What is not covered?', a: 'Bookmarks, comments, form field values and attached files are not searched. Text inside scanned images is not searchable either: drag a box over it instead, and its pixels are blanked.' },
    { q: 'Is my file uploaded?', a: 'No. Searching and redacting run in your browser with MuPDF.' },
  ],
};
