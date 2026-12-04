import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'svg-to-png',
  added: '2026-12-02',
  name: 'SVG to PNG',
  category: 'image',
  summary: 'Render SVG files to crisp PNG images at any scale or exact width, on a transparent or solid background, many files at once.',
  keywords: ['svg', 'png', 'svg to png', 'rasterize', 'rasterise', 'export svg', 'vector to png', 'icon', 'logo', 'retina', '2x'],
  accepts: ['image/svg+xml', '.svg'],
  outputs: ['image/png'],
  wave: 1,
  steps: ['Drop one or more SVG files.', 'Choose a scale such as 2x, or an exact width, and a background.', 'Download the PNG files, or a zip of all of them.'],
  faq: [
    { q: 'What size is 1x?', a: 'The width and height written in the SVG (converted to pixels from units such as pt or mm). If the file has only a viewBox, its width and height are used.' },
    { q: 'Why do some SVGs look different?', a: 'Your browser draws the SVG as an image, so external files, web fonts loaded from other sites and scripts are ignored. Text set in a font you do not have falls back to a system font.' },
    { q: 'Is there a size limit?', a: 'Each PNG can be up to 16 million pixels (for example 4000 × 4000), which keeps it within what phones can draw.' },
  ],
};
