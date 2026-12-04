import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'crop-image',
  added: '2026-12-02',
  name: 'Crop images',
  category: 'image',
  summary: 'Crop photos with a draggable box and ratio presets such as 1:1, 4:5, 16:9, 9:16 and social sizes, then apply the same crop to a whole batch.',
  keywords: ['crop', 'trim', 'cut', 'aspect ratio', 'square', '1:1', '4:5', '16:9', '9:16', 'instagram crop', 'reframe', 'cut out'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg', '.jxl'],
  outputs: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  wave: 1,
  steps: ['Drop one image, or several that need the same crop.', 'Pick a ratio, then drag the box or its corners (arrow keys work too).', 'Crop and download. Other images get the same ratio, centred.'],
  faq: [
    { q: 'Can I crop with the keyboard?', a: 'Yes. Focus the crop box, then use the arrow keys to move it (hold Shift for 10 pixels at a time) and Alt or Option with the arrows to resize. You can also type exact numbers into X, Y, Width and Height.' },
    { q: 'How does batch crop work?', a: 'The image you are looking at is cropped exactly as drawn. With a fixed ratio, every other image gets the largest centred crop of that ratio. With Free, the others get the same box relative to their size.' },
    { q: 'What do the social sizes do?', a: 'They lock the box to that shape and then resize the result to exactly that many pixels, for example 1080 × 1350 for an Instagram portrait post.' },
  ],
};
