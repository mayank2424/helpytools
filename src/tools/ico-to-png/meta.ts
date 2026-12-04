import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: ICO to PNG.
 */
export const meta: ToolMeta = {
  slug: 'ico-to-png',
  added: '2026-12-04',
  name: 'ICO to PNG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'png', from: 'ico' },
  summary: 'Turn Windows ICO icons and favicons into PNG images in bulk, keeping transparency.',
  keywords: ['ico to png', 'favicon to png', 'icon to png', 'convert ico', 'open ico'],
  wave: 1,
  steps: ['Drop one or more ICO files.', 'PNG is already picked, so just press Convert.', 'Download each PNG, or all of them as one zip.'],
  faq: [
    { q: 'An ICO holds several sizes. Which one do I get?', a: 'You get one PNG per icon file, taken from one of the sizes stored inside. Check its width and height after converting.' },
    { q: 'Is transparency kept?', a: 'Yes. PNG supports transparency, so the clear corners of the icon stay clear.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
