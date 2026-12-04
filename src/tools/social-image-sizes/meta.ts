import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'social-image-sizes',
  added: '2026-12-04',
  name: 'Social media image sizes',
  category: 'social',
  summary: 'Drop one image and export it cropped to the official sizes for Instagram, X, LinkedIn, Facebook, YouTube, Pinterest and more, as one zip.',
  keywords: ['social media image sizes', 'instagram size', 'linkedin banner size', 'x header size', 'twitter header', 'youtube banner', 'facebook cover', 'pinterest pin size', 'profile picture size', 'resize for instagram', 'crop for social', 'image sizes 2026'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg'],
  outputs: ['image/jpeg', 'image/png'],
  wave: 2,
  steps: [
    'Drop one image, ideally a large photo.',
    'Set the shared focal point, untick the slots you do not need, and drag inside any preview to fine tune that crop.',
    'Export, then download every size as one zip or one at a time.',
  ],
  faq: [
    { q: 'Where do the sizes come from?', a: 'Only from each platform’s own help or developer pages. Every slot links to its source, and the list was checked on 4 December 2026. When a platform gives only a ratio or a minimum, the slot says which pixel size HelpyTools picked.' },
    { q: 'Why is there no Instagram profile photo or Threads size?', a: 'Their official pages do not state one, so HelpyTools leaves them out instead of guessing. The “Not listed” section explains each gap.' },
    { q: 'Do profile photos come out round?', a: 'No. Platforms upload a square and crop it to a circle themselves, so the export is square. The preview shades the corners that will be hidden.' },
    { q: 'Is my image uploaded?', a: 'No. Cropping and encoding happen in this tab with your browser’s own canvas. Nothing leaves your device.' },
  ],
};
