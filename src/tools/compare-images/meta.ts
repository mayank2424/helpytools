import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'compare-images',
  added: '2026-12-04',
  name: 'Compare images',
  category: 'image',
  summary: 'Compare two images side by side, with a draggable slider, or as a difference view that marks changed pixels and shows the percentage changed.',
  keywords: ['compare images', 'image diff', 'image difference', 'spot the difference', 'before and after', 'visual diff', 'screenshot diff', 'pixel diff', 'compare photos', 'image comparison slider'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg', '.jxl'],
  outputs: ['image/png'],
  wave: 2,
  steps: ['Drop the first image on A and the second on B.', 'Switch between side by side, the slider and the difference view.', 'Raise the tolerance to ignore tiny changes, and download the difference image.'],
  faq: [
    { q: 'What if the images are different sizes?', a: 'Image B is lined up with image A. If it has the same shape it is scaled to A\'s size; if not, it is scaled to fit inside A\'s frame and centred, and the edges it does not cover count as changed. The page says which happened.' },
    { q: 'Why does a re-saved JPG show changes everywhere?', a: 'JPG compression shifts pixel values slightly each time it is saved. Raise the tolerance to about 10 to 20 to ignore that noise and see only real edits.' },
    { q: 'How is the percentage worked out?', a: 'Every pixel of A is compared with the pixel at the same place in B. If any of red, green, blue or alpha differs by more than the tolerance, the pixel counts as changed. The percentage is changed pixels over all pixels.' },
  ],
};
