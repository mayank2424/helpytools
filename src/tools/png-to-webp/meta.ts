import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: PNG to WebP.
 */
export const meta: ToolMeta = {
  slug: 'png-to-webp',
  added: '2026-12-04',
  name: 'PNG to WebP',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'webp', from: 'png' },
  summary: 'Convert PNG images to WebP in bulk, keeping transparency, with lossless mode for graphics and a quality slider for photos.',
  keywords: ['png to webp', 'convert png to webp', 'webp converter', 'transparent webp', 'compress png'],
  wave: 1,
  steps: ['Drop one or more PNG files.', 'WebP is already picked. Tick Lossless for logos and screenshots, or set a quality for photos.', 'Download each WebP, or all of them as one zip.'],
  faq: [
    { q: 'Is transparency kept?', a: 'Yes. WebP supports transparency, so clear areas of the PNG stay clear.' },
    { q: 'Lossless or lossy?', a: 'Lossless keeps every pixel exactly as in the PNG and suits logos, icons and screenshots. Lossy, with the quality slider, makes much lighter files for photos.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
