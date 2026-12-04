import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Social media image sizes: X post image size.
 * Sizes come from src/tools/social-image-sizes/sizes.ts, source https://docs.x.com/x-api/media/quickstart/best-practices, checked 2026-12-04.
 */
export const meta: ToolMeta = {
  slug: 'x-post-image',
  added: '2026-12-04',
  name: 'X post image size',
  category: 'social',
  base: 'social-image-sizes',
  preset: { slots: 'x-post' },
  summary: 'Crop an image to 1600 × 900, a 16:9 size for X (Twitter) posts, kept under the 5 MB limit.',
  keywords: ['x post image size', 'twitter image size', 'twitter post size', 'x image size', '16:9', 'tweet image'],
  wave: 1,
  steps: ['Drop one image.', 'The X post slot is already ticked. Drag inside the preview to frame it.', 'Export and download the image.'],
  faq: [
    { q: 'Why 1600 × 900?', a: 'X recommends 16:9 or 1:1 and allows images up to 5 MB. The 1600 px width is HelpyTools’s choice within that.' },
    { q: 'What if the file is over 5 MB?', a: 'For JPG, the quality steps down until it fits. If it still cannot fit, the page says so.' },
    { q: 'Is my image uploaded?', a: 'No. Cropping and encoding happen in this tab. Nothing leaves your device.' },
  ],
};
