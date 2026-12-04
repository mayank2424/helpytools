import type { ToolMeta } from '../../kit/types';

/** Preset of json-formatter: JSON formatter showing the minified view. */
export const meta: ToolMeta = {
  slug: 'json-minifier',
  added: '2026-12-04',
  name: 'JSON minifier',
  category: 'dev',
  base: 'json-formatter',
  preset: { view: 'minified' },
  summary: 'Minify JSON by removing all whitespace, after checking that it is valid, and see the size before and after.',
  keywords: ['json minifier', 'minify json', 'compress json', 'json compact', 'remove whitespace json', 'one line json'],
  wave: 1,
  steps: [
    'Paste JSON or open a .json file.',
    'The Minified view is already picked, so compact JSON appears as soon as it is valid.',
    'Copy it or download it as a .min.json file.',
  ],
  faq: [
    { q: 'Does minifying change my data?', a: 'No. Only spaces and line breaks between values are removed. Keys, values and their order stay the same, and big numbers are kept exactly as written.' },
    { q: 'What if my JSON has an error?', a: 'Nothing is minified until it is valid. The page shows the line and column of the first problem and the code around it.' },
    { q: 'Is my JSON uploaded?', a: 'No. It is checked and minified in this tab. Nothing leaves your device.' },
  ],
};
