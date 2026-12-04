import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'code-minifier',
  added: '2026-12-02',
  name: 'JS, CSS and HTML minifier',
  category: 'dev',
  summary: 'Minify JavaScript with Terser, and CSS and HTML with a careful whitespace and comment stripper. See the size before and after.',
  keywords: ['minify', 'minifier', 'compress javascript', 'minify js', 'minify css', 'minify html', 'uglify', 'terser', 'shrink code', 'reduce file size', 'js compressor', 'css compressor'],
  accepts: ['.js', '.mjs', '.cjs', '.css', '.html', '.htm', 'text/javascript', 'text/css', 'text/html'],
  outputs: ['text/javascript', 'text/css', 'text/html'],
  wave: 1,
  steps: [
    'Pick JavaScript, CSS or HTML, then paste code, open a file, or press Try an example.',
    'Choose what to keep, such as license comments. The minified code updates as you type.',
    'Check the size saving, then copy or download the result.',
  ],
  faq: [
    { q: 'How is JavaScript minified?', a: 'With Terser, which removes comments and whitespace, shortens local variable names and simplifies code without changing what it does. Tick ES module if your file uses import or export so top-level names are handled correctly.' },
    { q: 'Is the CSS and HTML minification safe?', a: 'It is deliberately conservative. It removes comments and extra whitespace, keeps strings, url() values and spaces that change meaning (such as a :hover or calc(1px + 2px)), and leaves <pre>, <textarea>, <script> and <style> contents alone unless you ask it to minify inline styles. It does not rename classes or drop rules.' },
    { q: 'Should I keep license comments?', a: 'If you ship third-party code, yes. Comments that start with /*! or contain @license or @preserve are kept when the option is on, as many licenses require.' },
  ],
};
