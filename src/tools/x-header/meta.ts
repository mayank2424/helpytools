import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Social media image sizes: X header size.
 * Sizes come from src/tools/social-image-sizes/sizes.ts, source https://help.x.com/en/managing-your-account/how-to-customize-your-profile, checked 2026-12-04.
 */
export const meta: ToolMeta = {
  slug: 'x-header',
  added: '2026-12-04',
  name: 'X header size',
  category: 'social',
  base: 'social-image-sizes',
  preset: { slots: 'x-header' },
  summary: 'Crop an image to the 1500 × 500 X (Twitter) profile header, choosing what stays in the wide frame.',
  keywords: ['x header size', 'twitter header size', 'twitter banner', '1500 x 500', 'x banner', 'twitter cover'],
  wave: 1,
  steps: ['Drop one image.', 'The X header slot is already ticked. Drag inside the preview to choose what stays in the 3:1 frame.', 'Export and download the image.'],
  faq: [
    { q: 'What size is the X header?', a: 'X’s help page gives 1500 × 500 px, a 3:1 ratio.' },
    { q: 'Can I make the X profile photo at the same time?', a: 'Yes. The X profile photo and post slots are listed below, unticked. Tick them and one export gives you all three.' },
    { q: 'Is my image uploaded?', a: 'No. Cropping and encoding happen in this tab. Nothing leaves your device.' },
  ],
};
