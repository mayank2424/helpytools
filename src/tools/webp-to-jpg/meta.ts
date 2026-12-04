import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: WebP to JPG.
 */
export const meta: ToolMeta = {
  slug: 'webp-to-jpg',
  added: '2026-12-04',
  name: 'WebP to JPG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'jpeg', from: 'webp' },
  summary: 'Turn WebP images saved from the web into JPG files that every app opens, in bulk, with a quality slider.',
  keywords: ['webp to jpg', 'webp to jpeg', 'convert webp', 'open webp', 'save webp as jpg'],
  wave: 1,
  steps: ['Drop one or more WebP files.', 'JPG is already picked. Set the quality and the colour for transparent areas.', 'Download each JPG, or all of them as one zip.'],
  faq: [
    { q: 'Why convert WebP to JPG?', a: 'Some older apps, editors and upload forms do not accept WebP. JPG opens almost everywhere.' },
    { q: 'What happens to transparent areas?', a: 'JPG has no transparency, so they are filled with the background colour you pick, white unless you change it.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
