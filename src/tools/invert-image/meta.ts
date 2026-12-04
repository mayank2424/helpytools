import type { ToolMeta } from '../../kit/types';

/**
 * Preset of the Image editor: Invert image colours.
 */
export const meta: ToolMeta = {
  slug: 'invert-image',
  added: '2026-12-04',
  name: 'Invert image colours',
  category: 'image',
  base: 'image-editor',
  preset: { filter: 'invert' },
  summary: 'Make a negative of a photo or scan by inverting its colours, then crop and export it, right in your browser.',
  keywords: ['invert colors', 'invert image', 'negative image', 'invert colours', 'reverse colors'],
  wave: 1,
  steps: ['Drop an image.', 'The Invert filter is already on. Each colour is swapped for its opposite.', 'Export as JPG, PNG or WebP.'],
  faq: [
    { q: 'What does invert do exactly?', a: 'Each red, green and blue value becomes 255 minus itself, so white turns black, black turns white and blue turns yellow. Transparency is left as it is.' },
    { q: 'Why is everything gray at half strength?', a: 'At 50 percent every colour sits halfway between itself and its opposite, which is mid gray. Use 100 percent for a true negative.' },
    { q: 'Is my photo uploaded?', a: 'No. The editor works on the photo in this tab. Nothing leaves your device.' },
  ],
};
