import type { ToolMeta } from '../../kit/types';

/**
 * Preset of the Image editor: Grayscale image.
 */
export const meta: ToolMeta = {
  slug: 'grayscale-image',
  added: '2026-12-04',
  name: 'Grayscale image',
  category: 'image',
  base: 'image-editor',
  preset: { filter: 'mono' },
  summary: 'Turn a colour photo black and white in your browser, with a strength slider and the full editor to crop and adjust.',
  keywords: ['grayscale', 'black and white photo', 'greyscale', 'remove colour', 'monochrome'],
  wave: 1,
  steps: ['Drop a photo.', 'The Grayscale filter is already on. Lower Strength for a muted colour look, or add contrast in Adjust.', 'Export as JPG, PNG or WebP.'],
  faq: [
    { q: 'How are colours turned into gray?', a: 'Each pixel becomes one brightness value that weighs green most and blue least, close to how bright each colour looks to the eye.' },
    { q: 'Can I keep a little colour?', a: 'Yes. Lower the Strength slider and some of the original colour comes back.' },
    { q: 'Is my photo uploaded?', a: 'No. The editor works on the photo in this tab. Nothing leaves your device.' },
  ],
};
