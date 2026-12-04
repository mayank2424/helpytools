import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Social media image sizes: Facebook cover size.
 * Sizes come from src/tools/social-image-sizes/sizes.ts, source https://www.facebook.com/help/125379114252045, checked 2026-12-04.
 */
export const meta: ToolMeta = {
  slug: 'facebook-cover',
  added: '2026-12-04',
  name: 'Facebook cover size',
  category: 'social',
  base: 'social-image-sizes',
  preset: { slots: 'facebook-page-cover' },
  summary: 'Crop an image to the 851 × 315 Facebook Page cover, choosing what stays in the wide frame.',
  keywords: ['facebook cover size', 'facebook cover photo', 'facebook page cover', '851 x 315', 'facebook banner'],
  wave: 1,
  steps: ['Drop one image.', 'The Facebook Page cover slot is already ticked. Drag inside the preview to frame it.', 'Export as JPG and download the image.'],
  faq: [
    { q: 'Where does 851 × 315 come from?', a: 'Facebook’s Page help gives 851 × 315 px for Page covers. It also says covers load fastest as an sRGB JPG under 100 KB.' },
    { q: 'Is this for personal profiles too?', a: 'The size is the one Facebook’s Page help states. HelpyTools uses only sizes a platform states, so there is no separate slot for personal profile covers.' },
    { q: 'Is my image uploaded?', a: 'No. Cropping and encoding happen in this tab. Nothing leaves your device.' },
  ],
};
