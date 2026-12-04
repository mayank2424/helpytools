import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Social media image sizes: LinkedIn post image size.
 * Sizes come from src/tools/social-image-sizes/sizes.ts, source https://www.linkedin.com/help/linkedin/answer/a563309, checked 2026-12-04.
 */
export const meta: ToolMeta = {
  slug: 'linkedin-post-image',
  added: '2026-12-04',
  name: 'LinkedIn post image size',
  category: 'social',
  base: 'social-image-sizes',
  preset: { slots: 'linkedin-post' },
  summary: 'Crop an image to 1200 × 627, the size LinkedIn gives for company page post images, under its 3 MB limit.',
  keywords: ['linkedin post image size', 'linkedin image size', 'linkedin post size', '1200 x 627', 'linkedin share image'],
  wave: 1,
  steps: ['Drop one image.', 'The LinkedIn post slot is already ticked. Drag inside the preview to frame it.', 'Export and download the image.'],
  faq: [
    { q: 'Where does 1200 × 627 come from?', a: 'LinkedIn’s company page help lists 1200 × 627 px for post images, with a 3 MB limit.' },
    { q: 'Does it work for personal posts too?', a: 'The size is the one LinkedIn’s company page help lists. HelpyTools uses only sizes a platform states, so there is no separate slot for personal posts.' },
    { q: 'Is my image uploaded?', a: 'No. Cropping and encoding happen in this tab. Nothing leaves your device.' },
  ],
};
