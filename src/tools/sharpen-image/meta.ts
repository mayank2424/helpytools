import type { ToolMeta } from '../../kit/types';

/**
 * Preset of the Image editor: Sharpen image.
 */
export const meta: ToolMeta = {
  slug: 'sharpen-image',
  added: '2026-12-04',
  name: 'Sharpen image',
  category: 'image',
  base: 'image-editor',
  preset: { sharpen: 40 },
  summary: 'Make a slightly soft photo crisper with a sharpen slider, then crop, adjust and export it, all in your browser.',
  keywords: ['sharpen', 'sharpen photo', 'unblur', 'crisper image', 'enhance detail'],
  wave: 1,
  steps: ['Drop a photo.', 'Sharpen is already set to 40 in Adjust. Move the slider, and press Before to compare.', 'Export as JPG, PNG or WebP.'],
  faq: [
    { q: 'Can it fix a blurry photo?', a: 'Only a little. Sharpening raises contrast along edges, which makes slight softness look crisper, but it cannot bring back detail that was never captured.' },
    { q: 'How much should I use?', a: 'Start low. Too much shows bright halos along edges and makes noise more visible.' },
    { q: 'Is my photo uploaded?', a: 'No. The editor works on the photo in this tab. Nothing leaves your device.' },
  ],
};
