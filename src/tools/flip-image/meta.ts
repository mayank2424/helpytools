import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Rotate and flip images: flip left to right.
 */
export const meta: ToolMeta = {
  slug: 'flip-image',
  added: '2026-12-04',
  name: 'Flip image',
  category: 'image',
  base: 'rotate-image',
  preset: { flip: 'h' },
  summary: 'Mirror photos left to right or top to bottom in bulk, for selfies, scans and designs, right in your browser.',
  keywords: ['flip image', 'mirror image', 'flip photo', 'mirror selfie', 'reverse image', 'flip horizontally', 'flip vertically'],
  wave: 1,
  steps: ['Drop one or more images.', 'Flip left to right is already on. Press Flip top to bottom too if you need it.', 'Save, then download each file or all as one zip.'],
  faq: [
    { q: 'Is flipping the same as rotating?', a: 'No. Flipping makes a mirror image, so text reads backwards. Rotating by 180 degrees turns the picture upside down without mirroring it.' },
    { q: 'Does flipping lose quality?', a: 'The pixels are moved exactly, with no resampling. A JPG is still saved again, so pick a quality of 95 or more, or PNG, to keep it pristine.' },
    { q: 'Why do front camera selfies look mirrored?', a: 'Many phones show or save the front camera picture as a mirror. Flipping left to right puts text and faces back the way others see them.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
