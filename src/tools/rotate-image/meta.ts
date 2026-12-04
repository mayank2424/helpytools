import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'rotate-image',
  added: '2026-12-02',
  name: 'Rotate and flip images',
  category: 'image',
  summary: 'Rotate photos by 90, 180 or 270 degrees or any angle, flip them, and fix sideways phone photos by applying their EXIF orientation.',
  keywords: ['rotate', 'flip', 'mirror', 'turn', 'straighten', 'sideways photo', 'upside down', 'orientation', 'exif orientation', '90 degrees', 'tilt'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.jxl'],
  outputs: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  wave: 1,
  steps: ['Drop the photos to turn. Sideways phone photos are shown the right way up.', 'Rotate by quarter turns or any angle, and flip if needed.', 'Save. The pixels are turned, so every app shows them the same way.'],
  faq: [
    { q: 'Why does a photo look sideways in some apps?', a: 'Phones save the picture as the sensor sees it and add an EXIF orientation tag saying how to turn it. Apps that ignore the tag show it sideways. Saving here applies the turn to the pixels and drops the tag.' },
    { q: 'What happens to the corners when I rotate by an angle?', a: 'The image grows to fit the turned picture. Corners are transparent for PNG, WebP and AVIF, or filled with the colour you pick (white by default for JPG).' },
    { q: 'Are quarter turns lossless?', a: 'The pixels are moved exactly, with no resampling. A JPG is still saved again, so use quality 95 or more, or PNG, to keep it pristine.' },
  ],
};
