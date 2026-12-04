import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Social media image sizes: YouTube banner size.
 * Sizes come from src/tools/social-image-sizes/sizes.ts, source https://support.google.com/youtube/answer/10456525, checked 2026-12-04.
 */
export const meta: ToolMeta = {
  slug: 'youtube-banner',
  added: '2026-12-04',
  name: 'YouTube banner size',
  category: 'social',
  base: 'social-image-sizes',
  preset: { slots: 'youtube-banner' },
  summary: 'Crop an image to the 2560 × 1440 YouTube channel banner, with the centre safe area marked so nothing important is cut.',
  keywords: ['youtube banner size', 'youtube channel art', 'youtube header', '2560 x 1440', 'channel banner'],
  wave: 1,
  steps: ['Drop one large image.', 'The YouTube banner slot is already ticked. Keep text inside the dashed safe area.', 'Export and download the image.'],
  faq: [
    { q: 'What is the dashed box?', a: 'YouTube shows only the centre 1235 × 338 px on every device. Keep text and logos inside it.' },
    { q: 'Is there a file size limit?', a: 'YouTube allows up to 6 MB. JPG exports step quality down to fit.' },
    { q: 'Is my image uploaded?', a: 'No. Cropping and encoding happen in this tab. Nothing leaves your device.' },
  ],
};
