import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'code-formatter',
  added: '2026-12-02',
  name: 'Code formatter',
  category: 'dev',
  summary: 'Format HTML, CSS, JavaScript, TypeScript, JSON, Markdown and YAML with Prettier, right in your browser, with indent and quote options.',
  keywords: ['code formatter', 'prettier', 'beautify', 'beautifier', 'format javascript', 'format html', 'format css', 'format typescript', 'js beautifier', 'html beautifier', 'pretty print', 'indent code', 'prettier online'],
  accepts: ['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.html', '.htm', '.css', '.scss', '.json', '.md', '.markdown', '.yml', '.yaml', 'text/plain', '.txt'],
  wave: 1,
  steps: [
    'Pick the language, then paste code, open a file, or press Try an example.',
    'Choose indent, line width, semicolons and quotes. The formatted code updates as you type.',
    'Copy the result or download it with the right file extension.',
  ],
  faq: [
    { q: 'Is this the real Prettier?', a: 'Yes. It runs Prettier\'s official standalone build with its parsers for each language, so the output matches Prettier with the same options. The parsers load the first time you format.' },
    { q: 'Why does it say my code has an error?', a: 'Prettier has to parse code before it can lay it out, so it stops on syntax errors and reports the line and column. Fix that spot, or check that the right language is selected.' },
    { q: 'Is my code uploaded?', a: 'No. Formatting happens in your browser and the page makes no network requests with your code.' },
  ],
};
