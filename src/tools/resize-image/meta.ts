import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'resize-image',
  added: '2026-12-02',
  name: 'Resize images',
  category: 'image',
  summary: 'Resize photos by exact pixels, a percentage, the longest side or a social media size, with high-quality Lanczos resampling, many at once.',
  keywords: ['resize', 'scale', 'make smaller', 'dimensions', 'width', 'height', 'pixels', 'instagram size', 'thumbnail', 'downscale', 'enlarge', 'social media size'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg', '.jxl'],
  outputs: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  wave: 1,
  steps: ['Drop one or more images.', 'Pick pixels, percent, longest side or a social size, and whether to crop to fill.', 'Download the resized images, or a zip of all of them.'],
  faq: [
    { q: 'Which resampling is used?', a: 'Lanczos3 by default, computed in linear light with premultiplied alpha, which keeps edges crisp and avoids dark fringes. Mitchell, Catmull-Rom and bilinear are there if you prefer a softer or faster result.' },
    { q: 'What does Keep aspect ratio do when I enter both sizes?', a: 'The image is scaled to fit inside that box without stretching. Untick it to stretch to exactly those numbers.' },
    { q: 'How do social sizes handle a different shape?', a: 'Crop to fill cuts the edges evenly so the image covers the whole size. Fit inside keeps the whole picture, so one side may come out shorter.' },
  ],
};
