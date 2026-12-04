import type { ToolMeta } from '../../kit/types';

/** Preset of code-formatter: Code formatter set to JavaScript. */
export const meta: ToolMeta = {
  slug: 'javascript-formatter',
  added: '2026-12-04',
  name: 'JavaScript formatter',
  category: 'dev',
  base: 'code-formatter',
  preset: { lang: 'javascript' },
  summary: 'Beautify JavaScript with Prettier, with your choice of indent, line width, semicolons and quote style.',
  keywords: ['javascript formatter', 'js formatter', 'js beautifier', 'format javascript', 'prettify js', 'javascript pretty print'],
  wave: 1,
  steps: [
    'Paste JavaScript code or open a .js file.',
    'JavaScript is already picked, so the formatted code appears as you type. Adjust indent and line width if you like.',
    'Copy the result or download it as a .js file.',
  ],
  faq: [
    { q: 'Does it support JSX and modern syntax?', a: 'Yes. It uses Prettier\'s Babel parser, which reads modern JavaScript, JSX, import and export, and top level await.' },
    { q: 'Can it make minified code readable?', a: 'It restores line breaks and indentation. Names that a minifier shortened, such as a and b, stay short, since the original names are gone.' },
    { q: 'Is my code uploaded?', a: 'No. Prettier runs in this tab and the page sends your code nowhere.' },
  ],
};
