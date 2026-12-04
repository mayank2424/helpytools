import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: SVG to JPG.
 */
export const meta: ToolMeta = {
  slug: 'svg-to-jpg',
  added: '2026-12-04',
  name: 'SVG to JPG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'jpeg', from: 'svg' },
  summary: 'Render SVG graphics to JPG images in bulk, on a background colour you choose, right in your browser.',
  keywords: ['svg to jpg', 'svg to jpeg', 'convert svg', 'vector to jpg', 'rasterize svg'],
  wave: 1,
  steps: ['Drop one or more SVG files.', 'JPG is already picked. Pick the background colour and quality.', 'Download each JPG, or all of them as one zip.'],
  faq: [
    { q: 'What size is the JPG?', a: 'The width and height written in the SVG, or its viewBox when it has none. For a bigger render, use SVG to PNG, which has a scale setting.' },
    { q: 'What happens to the transparent background?', a: 'JPG has no transparency, so it is filled with the background colour you pick, white unless you change it.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
