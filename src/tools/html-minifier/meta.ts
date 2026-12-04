import type { ToolMeta } from '../../kit/types';

/** Preset of code-minifier: Code minifier set to HTML. */
export const meta: ToolMeta = {
  slug: 'html-minifier',
  added: '2026-12-04',
  name: 'HTML minifier',
  category: 'dev',
  base: 'code-minifier',
  preset: { lang: 'html' },
  summary: 'Shrink HTML by removing comments and extra whitespace, leaving <pre>, <textarea> and scripts untouched.',
  keywords: ['html minifier', 'minify html', 'compress html', 'html compressor', 'remove whitespace html'],
  wave: 1,
  steps: [
    'Paste HTML or open a .html file.',
    'HTML is already picked, so the minified code and the size saved appear as you type.',
    'Copy the result or download it as a .min.html file.',
  ],
  faq: [
    { q: 'What does it remove?', a: 'Comments and extra whitespace between tags and attributes. Conditional comments are kept, and you can tick Keep comments to keep all of them.' },
    { q: 'Is it safe for my page?', a: 'It is deliberately cautious: the contents of <pre>, <textarea> and <script> are left as they are, and inline <style> blocks are minified only when that option is on.' },
    { q: 'Is my code uploaded?', a: 'No. Minification runs in this tab. Nothing you paste leaves your device.' },
  ],
};
