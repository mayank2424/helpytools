import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'svg-optimizer',
  added: '2026-12-02',
  name: 'SVG optimizer',
  category: 'image',
  summary: 'Shrink SVG files with SVGO, using safe defaults and clear toggles, and compare the before and after size and look side by side.',
  keywords: ['svg', 'svgo', 'optimize svg', 'optimise svg', 'minify svg', 'compress svg', 'clean svg', 'svgomg', 'vector', 'icon'],
  accepts: ['image/svg+xml', '.svg'],
  outputs: ['image/svg+xml'],
  wave: 1,
  steps: ['Drop one or more SVG files.', 'Keep the safe defaults, or switch options such as precision and ids.', 'Check the preview, then download the smaller files.'],
  faq: [
    { q: 'Is it safe for my icons?', a: 'The defaults use SVGO’s standard preset, which keeps the viewBox and the picture. Check the side by side preview: if something looks off, lower the rounding (raise precision) or untick merging paths.' },
    { q: 'When should I turn off Clean up ids?', a: 'When CSS or JavaScript outside the SVG refers to ids inside it, for example an icon sprite used with <use href="#icon">. Cleaning ids would rename or remove them.' },
    { q: 'What does precision do?', a: 'It is how many decimal places coordinates keep. 3 is a good default; 1 or 2 is smaller but can shift tiny details.' },
  ],
};
