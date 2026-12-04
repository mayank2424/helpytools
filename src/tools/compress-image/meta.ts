import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'compress-image',
  added: '2026-12-02',
  name: 'Compress images',
  category: 'image',
  summary: 'Shrink JPG, PNG, WebP and AVIF photos with a quality slider and optional maximum size, and see every file’s saving before you download.',
  keywords: ['compress', 'shrink', 'reduce size', 'optimize', 'optimise', 'smaller', 'tinypng', 'jpeg', 'png', 'webp', 'avif', 'kb', 'mozjpeg', 'oxipng'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff'],
  outputs: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  wave: 1,
  steps: ['Drop the photos you want smaller. Many at once is fine.', 'Set the quality, and a maximum width or height if they are large.', 'Compare before and after, then download the files or a zip.'],
  faq: [
    { q: 'What quality should I use?', a: 'For photos on the web, 70 to 80 usually looks the same as the original at a fraction of the size. Drag the slider on the before and after preview to check.' },
    { q: 'Why was a file kept as it was?', a: 'If the compressed version comes out the same size or larger (common for files that are already well compressed), HelpyTools keeps your original and tells you, so you never get a worse file.' },
    { q: 'How are PNG files made smaller?', a: 'Below quality 100, colours are reduced to a palette of at most 256, then the file is optimised with oxipng. At 100 only the lossless optimisation runs.' },
    { q: 'Does it keep camera data?', a: 'Not by default: compressed files have EXIF removed, which also removes any location. Tick Keep camera data to copy it into JPG output.' },
  ],
};
