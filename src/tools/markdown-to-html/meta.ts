import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'markdown-to-html',
  added: '2026-12-02',
  name: 'Markdown to HTML',
  category: 'text',
  summary: 'Convert Markdown to clean, safe HTML as you type, or to a complete standalone web page with readable CSS. Several files at once work too.',
  keywords: ['md to html', 'markdown converter', 'markdown to web page', 'render markdown', 'gfm', 'github markdown', 'readme to html'],
  accepts: ['.md', '.markdown', '.txt', 'text/markdown', 'text/plain'],
  outputs: ['text/html'],
  wave: 1,
  steps: [
    'Paste Markdown, or open one or more .md files.',
    'Choose an HTML fragment or a full standalone page, and whether headings get link ids.',
    'Copy the HTML, download it, or check the rendered preview.',
  ],
  faq: [
    { q: 'Which Markdown does it understand?', a: 'GitHub flavoured Markdown: headings, emphasis, lists, task lists, tables, fenced code, strikethrough, autolinks and inline HTML, using the marked library.' },
    { q: 'Is the HTML safe to paste into a website?', a: 'It is sanitised with DOMPurify, so scripts, event handlers and javascript: links are removed. Ordinary HTML you wrote in the Markdown is kept.' },
    { q: 'What does the standalone page include?', a: 'A complete HTML document with a title taken from your first heading and a short built-in stylesheet for comfortable reading, in light and dark mode. It loads nothing from other websites.' },
  ],
};
