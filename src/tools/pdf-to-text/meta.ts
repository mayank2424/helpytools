import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'pdf-to-text',
  added: '2026-12-02',
  name: 'PDF to text',
  category: 'pdf',
  summary: 'Pull the text out of PDFs in reading order with paragraphs kept, as plain text or Markdown with page headings and titles.',
  keywords: ['pdf to text', 'extract text', 'pdf to txt', 'pdf to markdown', 'copy text from pdf', 'text extraction', 'read pdf'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['text/plain', 'text/markdown'],
  wave: 1,
  steps: ['Drop one or more PDFs.', 'Choose plain text or Markdown.', 'Press Extract text, then copy it or download .txt or .md files.'],
  faq: [
    { q: 'Why is a scanned PDF empty?', a: 'A scan is a picture of a page, with no text inside. Run it through OCR PDF first to add a text layer, then extract the text here.' },
    { q: 'How is the Markdown made?', a: 'Each page gets a heading, paragraphs are separated by blank lines, and lines set clearly larger than the body text become headings. Tables and columns come out as plain lines.' },
    { q: 'Is the text sent anywhere?', a: 'No. pdf.js reads the text in a background worker in this tab.' },
  ],
};
