import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Social media image sizes: Instagram post size.
 * Sizes come from src/tools/social-image-sizes/sizes.ts, source https://help.instagram.com/1631821640426723 and https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media, checked 2026-12-04.
 */
export const meta: ToolMeta = {
  slug: 'instagram-post-size',
  added: '2026-12-04',
  name: 'Instagram post size',
  category: 'social',
  base: 'social-image-sizes',
  preset: { slots: 'instagram-feed-square,instagram-feed-portrait,instagram-feed-landscape' },
  summary: 'Crop one photo to Instagram feed post sizes: square 1080 × 1080, portrait 1080 × 1350 and landscape 1080 × 566, in one zip.',
  keywords: ['instagram post size', 'instagram size', 'instagram portrait', 'instagram square', 'resize for instagram', '1080 x 1350'],
  wave: 1,
  steps: ['Drop one photo.', 'The three Instagram feed sizes are already ticked. Set the focal point or drag inside a preview.', 'Export and download them as one zip.'],
  faq: [
    { q: 'Which ratios does Instagram allow for feed posts?', a: 'Instagram asks for photos at least 1080 px wide with a ratio between 1.91:1 and 4:5.' },
    { q: 'Can I add other platforms?', a: 'Yes. Every other slot is listed below, unticked. Tick any you also want.' },
    { q: 'Is my image uploaded?', a: 'No. Cropping and encoding happen in this tab. Nothing leaves your device.' },
  ],
};
