import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'collage-maker',
  added: '2026-12-04',
  name: 'Collage maker',
  category: 'image',
  summary: 'Put 2 to 9 photos into a grid, 1 + 2 or strip layout, set the gap, background and output size, drag to swap or reframe, and save as JPG or PNG.',
  keywords: ['collage maker', 'photo collage', 'photo grid', 'picture collage', 'combine photos', 'photo layout', 'instagram grid', 'side by side photos', '2x2', '3x3', 'photo strip'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg', '.jxl'],
  outputs: ['image/jpeg', 'image/png'],
  wave: 2,
  steps: ['Drop 2 to 9 photos.', 'Pick a layout, output size, gap and background. Drag photos to swap them, or switch to reframing and drag to move a photo in its cell.', 'Press Make collage and download it.'],
  faq: [
    { q: 'How do I choose which part of a photo shows?', a: 'Each photo fills its cell and is cropped to fit. Set Dragging on the preview to Moves the photo in its cell and drag it, or select it and use the arrow keys. The zoom slider (or plus and minus) shows less of it, closer up.' },
    { q: 'Are my photos uploaded?', a: 'No. The collage is drawn on a canvas in this tab and saved straight to your device.' },
    { q: 'Which output size should I use?', a: 'Square 1080x1080 and Portrait 1080x1350 suit feed posts, Story 1080x1920 suits stories and reels covers, and Landscape 1920x1080 suits slides and screens.' },
  ],
};
