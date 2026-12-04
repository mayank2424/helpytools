import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: WebP to PNG.
 */
export const meta: ToolMeta = {
  slug: 'webp-to-png',
  added: '2026-12-04',
  name: 'WebP to PNG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'png', from: 'webp' },
  summary: 'Convert WebP images to PNG in bulk, keeping transparency, so they open in any editor without further quality loss.',
  keywords: ['webp to png', 'convert webp to png', 'webp converter', 'transparent png', 'save webp as png'],
  wave: 1,
  steps: ['Drop one or more WebP files.', 'PNG is already picked, so just press Convert.', 'Download each PNG, or all of them as one zip.'],
  faq: [
    { q: 'Is transparency kept?', a: 'Yes. PNG supports transparency, so clear areas of the WebP stay clear.' },
    { q: 'Why is the PNG bigger than the WebP?', a: 'PNG stores every pixel without lossy compression. A lossy WebP photo can come out several times larger as PNG, but it will not lose any more quality when you edit and save it again.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
