import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: HEIC to WebP.
 */
export const meta: ToolMeta = {
  slug: 'heic-to-webp',
  added: '2026-12-04',
  name: 'HEIC to WebP',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'webp', from: 'heic' },
  summary: 'Convert iPhone HEIC photos to light WebP files for the web, in bulk, decoded right in your browser.',
  keywords: ['heic to webp', 'heif to webp', 'iphone photo to webp', 'convert heic', 'heic converter'],
  wave: 1,
  steps: ['Drop one or more HEIC or HEIF photos.', 'WebP is already picked. Set the quality.', 'Download each WebP, or all of them as one zip.'],
  faq: [
    { q: 'How can a browser read HEIC?', a: 'HelpyTools decodes HEIC with a HEIF decoder that runs in this tab, so it works even where the browser cannot show HEIC itself.' },
    { q: 'Is the location data removed?', a: 'Yes. Date, camera and location data are not copied into the WebP, which makes it safer to post.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
