import type { ToolMeta } from '../../kit/types';

/** Preset of code-formatter: Code formatter set to Markdown. */
export const meta: ToolMeta = {
  slug: 'markdown-formatter',
  added: '2026-12-04',
  name: 'Markdown formatter',
  category: 'dev',
  base: 'code-formatter',
  preset: { lang: 'markdown' },
  summary: 'Tidy Markdown with Prettier: consistent list markers, headings, emphasis and tables, with code blocks formatted too.',
  keywords: ['markdown formatter', 'format markdown', 'markdown beautifier', 'prettify markdown', 'md formatter'],
  wave: 1,
  steps: [
    'Paste Markdown code or open a .md file.',
    'Markdown is already picked, so the formatted code appears as you type. Adjust indent and line width if you like.',
    'Copy the result or download it as a .md file.',
  ],
  faq: [
    { q: 'What does it change?', a: 'Layout only: underlined headings become # headings, list markers and numbering become consistent, and tables get aligned columns. The text itself stays the same.' },
    { q: 'Does it touch code blocks?', a: 'Fenced code blocks in languages Prettier knows here, such as JavaScript, CSS, HTML and YAML, are formatted too. Others are left as they are.' },
    { q: 'Is my code uploaded?', a: 'No. Prettier runs in this tab and the page sends your code nowhere.' },
  ],
};
