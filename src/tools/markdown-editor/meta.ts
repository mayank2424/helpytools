import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'markdown-editor',
  added: '2026-12-02',
  name: 'Markdown editor',
  category: 'text',
  summary: 'Write Markdown with a live preview side by side, a formatting toolbar and word count, then download it as .md or as an HTML page.',
  keywords: ['markdown preview', 'md editor', 'online markdown editor', 'readme editor', 'write markdown', 'markdown viewer', 'gfm editor'],
  accepts: ['.md', '.markdown', '.txt', 'text/markdown', 'text/plain'],
  outputs: ['text/markdown', 'text/html'],
  wave: 1,
  steps: [
    'Type Markdown on the left, or open a .md file. The preview updates as you write.',
    'Use the toolbar (or Cmd or Ctrl with B, I and K) for bold, italic, links, headings, lists, tables and code.',
    'Download the Markdown file, or an HTML page with clean styling. Your draft stays in this browser until you clear it.',
  ],
  faq: [
    { q: 'Is my draft saved?', a: 'Yes, in this browser\'s local storage on your device, so it survives a reload. It is never uploaded. Press Clear to remove it.' },
    { q: 'Why do some images not show in the preview?', a: 'Images hosted on other websites are not loaded in the preview, because loading them would tell that site you are here. They are kept in your Markdown and in the downloaded HTML. Images embedded as data URLs show normally.' },
    { q: 'Is the preview safe with HTML in my Markdown?', a: 'The preview is sanitised with DOMPurify, so scripts and event handlers in pasted HTML never run.' },
  ],
};
