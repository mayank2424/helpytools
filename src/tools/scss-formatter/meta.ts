import type { ToolMeta } from '../../kit/types';

/** Preset of code-formatter: Code formatter set to SCSS. */
export const meta: ToolMeta = {
  slug: 'scss-formatter',
  added: '2026-12-04',
  name: 'SCSS formatter',
  category: 'dev',
  base: 'code-formatter',
  preset: { lang: 'scss' },
  summary: 'Beautify SCSS with Prettier: nested rules indented, variables, mixins and @media blocks laid out consistently.',
  keywords: ['scss formatter', 'scss beautifier', 'format scss', 'sass formatter', 'prettify scss'],
  wave: 1,
  steps: [
    'Paste SCSS code or open a .scss file.',
    'SCSS is already picked, so the formatted code appears as you type. Adjust indent and line width if you like.',
    'Copy the result or download it as a .scss file.',
  ],
  faq: [
    { q: 'Does it handle nesting and variables?', a: 'Yes. It uses Prettier\'s SCSS parser, so nested rules, & selectors, $variables and mixins are understood and indented.' },
    { q: 'Does it support the indented Sass syntax?', a: 'No. Only SCSS, the syntax with braces and semicolons. Files in the older indented .sass syntax will not parse.' },
    { q: 'Is my code uploaded?', a: 'No. Prettier runs in this tab and the page sends your code nowhere.' },
  ],
};
