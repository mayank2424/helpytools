import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Social media image sizes: Instagram story size.
 * Sizes come from src/tools/social-image-sizes/sizes.ts, source https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media, checked 2026-12-04.
 */
export const meta: ToolMeta = {
  slug: 'instagram-story-size',
  added: '2026-12-04',
  name: 'Instagram story size',
  category: 'social',
  base: 'social-image-sizes',
  preset: { slots: 'instagram-story' },
  summary: 'Crop a photo to a 1080 × 1920 Instagram story or reel cover at 9:16, choosing what stays in frame.',
  keywords: ['instagram story size', 'story size', 'reel size', '9:16', '1080 x 1920', 'vertical photo'],
  wave: 1,
  steps: ['Drop one photo.', 'The Instagram story slot is already ticked. Drag inside the preview to choose what stays in frame.', 'Export and download the image.'],
  faq: [
    { q: 'Where does 1080 × 1920 come from?', a: 'Instagram recommends 9:16 for stories and reels. The 1080 px width matches its feed width, so that part is HelpyTools’s choice.' },
    { q: 'My photo is landscape. What happens?', a: 'It is cropped to 9:16, so the sides are cut. Move the focal point to keep the part that matters.' },
    { q: 'Is my image uploaded?', a: 'No. Cropping and encoding happen in this tab. Nothing leaves your device.' },
  ],
};
