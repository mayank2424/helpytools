import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'add-text-to-image',
  added: '2026-12-04',
  name: 'Add text or watermark to images',
  category: 'image',
  summary: 'Put a caption, credit or tiled watermark on many photos at once, with position presets, drag to place, size, colour and opacity.',
  keywords: ['watermark', 'add text', 'caption', 'copyright', 'logo text', 'stamp', 'text on photo', 'tiled watermark', 'protect photos', 'credit', 'label image'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg', '.jxl'],
  outputs: ['image/jpeg', 'image/png', 'image/webp'],
  wave: 1,
  steps: ['Drop one photo or a whole batch.', 'Type the text, pick a spot or drag it on the preview, and set size, colour and opacity. Turn on tiling for a watermark across the picture.', 'Apply. Every image gets the same placement, scaled to its own size, and comes back at full resolution.'],
  faq: [
    { q: 'Does the text stay the same size on photos of different sizes?', a: 'It scales with each photo: size is a share of the shorter side, so a credit looks the same on a phone photo and a camera photo.' },
    { q: 'What does a tiled watermark do?', a: 'It repeats the text across the whole picture at an angle, which makes it much harder to crop out than a single corner credit.' },
    { q: 'Which fonts can I use?', a: 'Sans, serif, mono and a bold poster face, drawn with fonts already on your device, so nothing is downloaded and the export matches the preview.' },
  ],
};
