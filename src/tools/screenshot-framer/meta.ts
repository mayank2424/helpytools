import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'screenshot-framer',
  added: '2026-12-04',
  name: 'Screenshot framer',
  category: 'image',
  summary: 'Put a screenshot on a soft background with padding, rounded corners, a shadow and an optional browser or macOS window frame, sized for X or Instagram.',
  keywords: ['screenshot beautifier', 'mockup', 'browser frame', 'mac window', 'screenshot background', 'pretty screenshot', 'social image', 'twitter image', 'rounded corners', 'drop shadow', 'showcase'],
  accepts: ['image/*', '.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg', '.jxl'],
  outputs: ['image/png'],
  wave: 1,
  steps: ['Drop or paste a screenshot.', 'Pick a background, padding, corners, shadow and a window frame if you like, and an output size.', 'Export a PNG ready to post.'],
  faq: [
    { q: 'Will my screenshot be cropped to fit a size like 1200 × 675?', a: 'No. It is scaled to fit inside the padding and centred, so nothing is cut off. Use "Fit the screenshot" to keep it at its own pixel size.' },
    { q: 'Can the background be transparent?', a: 'Yes. Choose Transparent and the PNG keeps an alpha channel, so only the window and its shadow are drawn.' },
    { q: 'Can I paste a screenshot?', a: 'Yes. Copy a screenshot to the clipboard and press Cmd or Ctrl and V on this page.' },
  ],
};
