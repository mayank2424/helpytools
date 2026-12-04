import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'markdown-to-pdf',
  added: '2026-12-02',
  name: 'Markdown to PDF',
  category: 'text',
  summary: 'Turn Markdown into a well typeset PDF on your device, with headings, lists, code blocks, tables, links and images, on A4 or Letter paper.',
  keywords: ['md to pdf', 'markdown pdf', 'convert markdown', 'readme to pdf', 'print markdown', 'markdown export', 'notes to pdf'],
  accepts: ['.md', '.markdown', '.txt', 'text/markdown', 'text/plain'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: [
    'Paste Markdown or open one or more .md files.',
    'Choose A4 or Letter, the margins, the text size and page numbers.',
    'Press Make PDF and download it. Links stay clickable and the text stays selectable.',
  ],
  faq: [
    { q: 'Is this a real PDF or a screenshot?', a: 'A real PDF with selectable, searchable text. The page layout is worked out on your device and written with pdf-lib, with IBM Plex Sans and Plex Mono embedded, so it looks the same everywhere.' },
    { q: 'Which characters are supported?', a: 'Latin (including accented letters), Cyrillic, Greek and Vietnamese, using the matching Plex font files. Characters outside those, such as emoji or Chinese, are replaced by a question mark because the fonts have no shapes for them.' },
    { q: 'Do images work?', a: 'PNG and JPEG images embedded as data URLs are placed in the PDF, scaled to fit the page. Images linked from other websites are not fetched, for privacy, and appear as their alt text instead.' },
  ],
};
