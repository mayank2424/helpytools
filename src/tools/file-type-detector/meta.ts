import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'file-type-detector',
  added: '2026-12-02',
  name: 'File type detector',
  category: 'everyday',
  summary: 'Find out what a file really is from its first bytes, for over 80 formats, and see when its extension is wrong.',
  keywords: ['file type', 'what file is this', 'magic number', 'file signature', 'mime type', 'identify file', 'wrong extension', 'unknown file', 'file format checker'],
  accepts: [],
  wave: 1,
  related: 'tidzy',
  steps: [
    'Drop one file or many. Only the first and last few kilobytes are read.',
    'Each file is identified by its signature bytes, not by its name.',
    'Files with a wrong extension are flagged, and you can download them renamed.',
  ],
  faq: [
    { q: 'How can it tell without the extension?', a: 'Most formats start with fixed signature bytes, often called a magic number: PNG files start with 89 50 4E 47, PDFs with %PDF. Zip based formats such as Word, Excel and EPUB are told apart by the file names stored inside the zip.' },
    { q: 'Is anything uploaded?', a: 'No. The file is read in your browser, and only its first 64 KB and last 64 KB are looked at, so even very large files are checked instantly.' },
    { q: 'Why is my text file only a best guess?', a: 'Plain text formats such as CSV, JSON, Markdown and code have no signature bytes, so the tool can only see that the file is text and make an educated guess from how it starts.' },
  ],
};
