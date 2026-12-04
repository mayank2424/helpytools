import type { ToolMeta } from '../../kit/types';

/** Preset of code-minifier: Code minifier set to CSS. */
export const meta: ToolMeta = {
  slug: 'css-minifier',
  added: '2026-12-04',
  name: 'CSS minifier',
  category: 'dev',
  base: 'code-minifier',
  preset: { lang: 'css' },
  summary: 'Shrink CSS by removing comments and whitespace, keeping strings, url() values and license comments safe.',
  keywords: ['css minifier', 'minify css', 'compress css', 'css compressor', 'css min'],
  wave: 1,
  steps: [
    'Paste CSS or open a .css file.',
    'CSS is already picked, so the minified code and the size saved appear as you type.',
    'Copy the result or download it as a .min.css file.',
  ],
  faq: [
    { q: 'What does it remove?', a: 'Comments and whitespace that never matters. Spaces that change meaning, such as in calc(1px + 2px) or before :hover, are kept.' },
    { q: 'Does it merge or drop rules?', a: 'No. It does not rename classes, merge selectors or remove rules, so the result behaves exactly like your original.' },
    { q: 'Are license comments kept?', a: 'Comments that start with /*! or contain @license or @preserve are kept while Keep license comments is ticked.' },
  ],
};
