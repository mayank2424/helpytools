import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'html-viewer',
  added: '2026-12-04',
  name: 'HTML viewer and live editor',
  category: 'dev',
  summary: 'Paste or open HTML and see it render live as you type, at phone, tablet or full width, with one-click formatting and scripts off unless you turn them on.',
  keywords: ['html viewer', 'html preview', 'live html editor', 'html renderer', 'view html file', 'html playground', 'test html', 'live reload', 'open html', 'html sandbox'],
  accepts: ['text/html', '.html', '.htm'],
  wave: 1,
  steps: [
    'Paste HTML, or open or drop an .html file.',
    'Watch the preview update as you type. Switch between phone, tablet and full width.',
    'Press Format to tidy the code, then copy it or download the file.',
  ],
  faq: [
    { q: 'Is it safe to preview HTML I did not write?', a: 'The preview runs in a sandboxed frame. Scripts are off by default, so only the markup and CSS render. If you turn scripts on, they run inside that sandbox, which cannot read this site or your other tabs, but only do it for code you trust.' },
    { q: 'Why do images or styles from my computer not show?', a: 'The preview only sees the HTML text. Links to files on your computer, like images/photo.jpg, are not available to it. Links to files on the web, and CSS inside a style tag, work.' },
    { q: 'What does Format do?', a: 'It reflows the HTML with Prettier, including style and script blocks, so nesting is easy to read. It runs in your browser and changes only spacing and line breaks.' },
  ],
};
