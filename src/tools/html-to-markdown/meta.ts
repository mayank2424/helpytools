import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'html-to-markdown',
  added: '2026-12-02',
  name: 'HTML to Markdown',
  category: 'text',
  summary: 'Convert HTML or a saved web page to clean Markdown with GitHub tables, task lists and fenced code, as you paste. Batches of files work too.',
  keywords: ['html to md', 'convert html', 'web page to markdown', 'turndown', 'html converter', 'gfm tables', 'copy page as markdown'],
  accepts: ['.html', '.htm', 'text/html'],
  outputs: ['text/markdown'],
  wave: 1,
  steps: [
    'Paste HTML, or open one or more .html files.',
    'Pick the heading style and list marker you like.',
    'Copy or download the Markdown. Tables become GitHub tables and scripts and styles are dropped.',
  ],
  faq: [
    { q: 'Are tables converted?', a: 'Yes. HTML tables become GitHub flavoured Markdown tables with column alignment kept. Line breaks inside cells become spaces, since Markdown table cells hold one line.' },
    { q: 'What happens to scripts, styles and forms?', a: 'Scripts, styles, iframes and embedded objects are removed. Everything else that has no Markdown equivalent is reduced to its text.' },
    { q: 'Which library does the conversion?', a: 'turndown, an open source HTML to Markdown converter, with extra rules here for tables, strikethrough and task lists. It runs in your browser.' },
  ],
};
