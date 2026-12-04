import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Social media image sizes: LinkedIn banner size.
 * Sizes come from src/tools/social-image-sizes/sizes.ts, source https://www.linkedin.com/help/linkedin/answer/a568217 and https://www.linkedin.com/help/linkedin/answer/a563309, checked 2026-12-04.
 */
export const meta: ToolMeta = {
  slug: 'linkedin-banner',
  added: '2026-12-04',
  name: 'LinkedIn banner size',
  category: 'social',
  base: 'social-image-sizes',
  preset: { slots: 'linkedin-background,linkedin-company-cover' },
  summary: 'Crop one image to the LinkedIn profile background (1584 × 396) and company page cover (1512 × 256) sizes.',
  keywords: ['linkedin banner size', 'linkedin background photo', 'linkedin cover photo', '1584 x 396', 'linkedin header'],
  wave: 1,
  steps: ['Drop one wide image.', 'Both LinkedIn banner slots are already ticked. Untick the one you do not need.', 'Export and download them as one zip.'],
  faq: [
    { q: 'Which banner is which?', a: 'The profile background (1584 × 396) sits behind your own profile. The company page cover (1512 × 256) sits at the top of a company page.' },
    { q: 'Is there a file size limit?', a: 'LinkedIn states 8 MB for the profile background. JPG exports step quality down to fit.' },
    { q: 'Is my image uploaded?', a: 'No. Cropping and encoding happen in this tab. Nothing leaves your device.' },
  ],
};
