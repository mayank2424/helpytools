import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: PNG to JPG.
 */
export const meta: ToolMeta = {
  slug: 'png-to-jpg',
  added: '2026-12-04',
  name: 'PNG to JPG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'jpeg', from: 'png' },
  summary: 'Turn PNG images into smaller JPG files in bulk, with a quality slider and a background colour for transparent areas.',
  keywords: ['png to jpg', 'png to jpeg', 'convert png', 'jpg converter', 'make png smaller'],
  wave: 1,
  steps: ['Drop one or more PNG files.', 'JPG is already picked. Set the quality and the colour that fills transparent areas.', 'Download each JPG, or all of them as one zip.'],
  faq: [
    { q: 'What happens to transparent parts of the PNG?', a: 'JPG has no transparency, so those areas are filled with the background colour you pick. It is white unless you change it.' },
    { q: 'Will the JPG be smaller?', a: 'For photos, usually yes, because JPG drops detail the eye barely sees. For flat graphics with few colours, such as logos or screenshots, the PNG can be the smaller file.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
