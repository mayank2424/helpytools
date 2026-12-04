import type { ToolMeta } from '../../kit/types';

/** Preset of code-minifier: Code minifier set to JavaScript. */
export const meta: ToolMeta = {
  slug: 'js-minifier',
  added: '2026-12-04',
  name: 'JavaScript minifier',
  category: 'dev',
  base: 'code-minifier',
  preset: { lang: 'javascript' },
  summary: 'Minify JavaScript with Terser: comments and whitespace removed, local names shortened, license comments kept if you like.',
  keywords: ['js minifier', 'javascript minifier', 'minify js', 'minify javascript', 'uglify js', 'terser online', 'compress javascript'],
  wave: 1,
  steps: [
    'Paste JavaScript or open a .js file.',
    'JavaScript is already picked, so the minified code and the size saved appear as you type.',
    'Copy the result or download it as a .min.js file.',
  ],
  faq: [
    { q: 'Which minifier is it?', a: 'Terser, run in your browser. It removes comments and whitespace, simplifies code and, with Shorten variable names on, renames local variables.' },
    { q: 'When should I tick ES module?', a: 'When the file uses import or export. Terser then treats the code as a module, which lets it handle top level names correctly.' },
    { q: 'Is my code uploaded?', a: 'No. Minification runs in this tab. Nothing you paste leaves your device.' },
  ],
};
