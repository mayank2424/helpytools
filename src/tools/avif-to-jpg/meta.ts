import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: AVIF to JPG.
 */
export const meta: ToolMeta = {
  slug: 'avif-to-jpg',
  added: '2026-12-04',
  name: 'AVIF to JPG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'jpeg', from: 'avif' },
  summary: 'Turn AVIF images into JPG files that older apps and upload forms accept, in bulk, with a quality slider.',
  keywords: ['avif to jpg', 'avif to jpeg', 'convert avif', 'open avif', 'avif converter'],
  wave: 1,
  steps: ['Drop one or more AVIF files.', 'JPG is already picked. Set the quality and the colour for transparent areas.', 'Download each JPG, or all of them as one zip.'],
  faq: [
    { q: 'What if my browser cannot show AVIF?', a: 'The file is still read: when the browser has no AVIF decoder of its own, HelpyTools decodes it with a bundled AVIF decoder in this tab.' },
    { q: 'What happens to transparent areas?', a: 'JPG has no transparency, so they are filled with the background colour you pick, white unless you change it.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
