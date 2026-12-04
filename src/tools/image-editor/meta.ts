import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'image-editor',
  added: '2026-12-04',
  name: 'Image editor',
  category: 'image',
  summary: 'Crop, straighten, adjust, filter, add text, draw, blur and resize one photo with undo, then export full size as JPG, PNG or WebP.',
  keywords: ['photo editor', 'edit photo', 'picture editor', 'crop', 'rotate', 'straighten', 'brightness', 'contrast', 'saturation', 'exposure', 'filter', 'grayscale', 'sepia', 'annotate', 'draw on image', 'arrow', 'add text', 'blur', 'pixelate', 'resize', 'online photoshop', 'markup'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg', '.jxl'],
  outputs: ['image/jpeg', 'image/png', 'image/webp'],
  wave: 1,
  steps: [
    'Drop one photo. Big photos are previewed smaller so editing stays quick.',
    'Pick a tool tab: crop, rotate, adjust, filters, text, draw, blur or resize. Undo with Cmd or Ctrl and Z.',
    'Export as JPG, PNG or WebP. The edits are drawn again on the full-size original.',
  ],
  faq: [
    { q: 'Do edits lower the quality as I go?', a: 'No. Every edit is kept as a step and the picture is drawn fresh from the original each time, so undoing or changing a slider never stacks losses. The only lossy step is the final JPG or WebP encode, which you control with the quality slider.' },
    { q: 'What size is the export?', a: 'The full resolution of the original after any crop, unless you set a size in the Resize tab. The preview may be smaller, but the export is not.' },
    { q: 'Can a blurred area be undone by someone who gets the file?', a: 'No. The area is rebuilt from blocks of averaged colour before it is smoothed, so the fine detail is not in the saved file. Undo only works here, before you export.' },
    { q: 'Can I use it without a mouse?', a: 'Yes. The tool tabs work with the arrow keys, every slider and button is reachable with Tab, and with the picture focused the arrow keys move the crop box, the selected text or the selected blur area. Delete removes the selected item.' },
  ],
};
