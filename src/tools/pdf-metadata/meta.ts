import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'pdf-metadata',
  added: '2026-12-02',
  name: 'PDF metadata editor',
  category: 'pdf',
  summary: 'See and edit a PDF\'s title, author, subject, keywords and dates, or strip all document metadata before you share it.',
  keywords: ['metadata', 'properties', 'title', 'author', 'remove metadata', 'strip metadata', 'privacy', 'document info', 'xmp', 'keywords'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop a PDF to read its document properties.', 'Edit the fields you want, or press Remove all metadata.', 'Download the updated PDF.'],
  faq: [
    { q: 'What does Remove all metadata remove?', a: 'The document information dictionary (title, author, subject, keywords, creator app, producer and dates) and the XMP metadata stream attached to the document.' },
    { q: 'Why might a reader show an old title after editing?', a: 'Some PDFs also carry XMP metadata, which some readers prefer. When you save edits here, that XMP copy is removed so readers show the values you typed.' },
    { q: 'Does it remove hidden content or comments?', a: 'No. Only document properties change. Page content, comments and attachments stay as they are.' },
  ],
};
