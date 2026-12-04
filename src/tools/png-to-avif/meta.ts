import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: PNG to AVIF.
 */
export const meta: ToolMeta = {
  slug: 'png-to-avif',
  added: '2026-12-04',
  name: 'PNG to AVIF',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'avif', from: 'png' },
  summary: 'Convert PNG images to compact AVIF files in bulk, keeping transparency, with a quality slider or lossless mode.',
  keywords: ['png to avif', 'convert png to avif', 'avif converter', 'transparent avif', 'compress png'],
  wave: 1,
  steps: ['Drop one or more PNG files.', 'AVIF is already picked. Set the quality, or tick Lossless.', 'Download each AVIF, or all of them as one zip.'],
  faq: [
    { q: 'Is transparency kept?', a: 'Yes. AVIF supports transparency, so clear areas of the PNG stay clear.' },
    { q: 'Why does it take a few seconds per image?', a: 'AVIF encoding does a lot of work to find the smallest file. It runs in a background worker, so the page stays usable.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
