import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'sprite-sheet',
  added: '2026-12-04',
  name: 'Sprite sheet maker',
  category: 'image',
  summary: 'Combine images into one sprite sheet (grid or tightly packed) with ready CSS and a JSON frame map, or split a sheet back into frames.',
  keywords: ['sprite sheet', 'spritesheet', 'css sprites', 'texture atlas', 'sprite packer', 'combine images', 'split sprite sheet', 'slice sprites', 'game sprites', 'image atlas'],
  accepts: ['image/*', '.png', '.webp', '.jpg', '.jpeg', '.gif', '.bmp', '.avif', '.svg', '.heic', '.tif', '.tiff', '.jxl'],
  outputs: ['image/png', 'text/css', 'application/json'],
  wave: 2,
  steps: ['Drop your sprite images, or switch to Split and drop one sheet.', 'Pick grid or packed, columns and padding (or the rows and columns to cut).', 'Download the sheet with its CSS and JSON, or the separate frames.'],
  faq: [
    { q: 'Grid or packed?', a: 'Grid gives every frame a cell the size of the largest image, which suits animation frames of one size. Packed places mixed sizes in rows, tallest first, so the sheet wastes less space.' },
    { q: 'How do I use the CSS?', a: 'Put the PNG next to the CSS file, then add both class names to an element, for example a span with class "sprite sprite-walk-01". Each frame class sets the width, height and background position.' },
    { q: 'What is in the JSON file?', a: 'The position and size of every frame by file name, plus the sheet size, laid out like the TexturePacker JSON hash format that many game engines read.' },
  ],
};
