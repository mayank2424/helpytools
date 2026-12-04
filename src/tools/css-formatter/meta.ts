import type { ToolMeta } from '../../kit/types';

/** Preset of code-formatter: Code formatter set to CSS. */
export const meta: ToolMeta = {
  slug: 'css-formatter',
  added: '2026-12-04',
  name: 'CSS formatter',
  category: 'dev',
  base: 'code-formatter',
  preset: { lang: 'css' },
  summary: 'Beautify minified or messy CSS with Prettier: one declaration per line, consistent spacing, media queries indented.',
  keywords: ['css formatter', 'css beautifier', 'format css', 'prettify css', 'unminify css', 'css pretty print'],
  wave: 1,
  steps: [
    'Paste CSS code or open a .css file.',
    'CSS is already picked, so the formatted code appears as you type. Adjust indent and line width if you like.',
    'Copy the result or download it as a .css file.',
  ],
  faq: [
    { q: 'Can it unminify a .min.css file?', a: 'Yes. Paste or open it and every rule and declaration gets its own line with consistent spacing.' },
    { q: 'Does it change my rules?', a: 'No. It only changes layout, such as spacing, line breaks and the case of hex colours. Selectors, values and the order of rules stay the same.' },
    { q: 'Is my code uploaded?', a: 'No. Prettier runs in this tab and the page sends your code nowhere.' },
  ],
};
