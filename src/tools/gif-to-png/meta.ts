import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: GIF to PNG.
 */
export const meta: ToolMeta = {
  slug: 'gif-to-png',
  added: '2026-12-04',
  name: 'GIF to PNG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'png', from: 'gif' },
  summary: 'Save GIF images as PNG files in bulk, keeping transparency. Animated GIFs give their first frame.',
  keywords: ['gif to png', 'convert gif', 'gif frame to png', 'gif converter', 'still from gif'],
  wave: 1,
  steps: ['Drop one or more GIF files.', 'PNG is already picked, so just press Convert.', 'Download each PNG, or all of them as one zip.'],
  faq: [
    { q: 'What happens to an animated GIF?', a: 'Only the first frame is saved as a PNG. To keep the motion, use GIF to video instead.' },
    { q: 'Is transparency kept?', a: 'Yes. Clear areas of the GIF stay clear in the PNG.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
