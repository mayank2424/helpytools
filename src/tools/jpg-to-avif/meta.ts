import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: JPG to AVIF.
 */
export const meta: ToolMeta = {
  slug: 'jpg-to-avif',
  added: '2026-12-04',
  name: 'JPG to AVIF',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'avif', from: 'jpeg' },
  summary: 'Convert JPG photos to AVIF, one of the most compact image formats, in bulk with a quality slider, right in your browser.',
  keywords: ['jpg to avif', 'jpeg to avif', 'convert to avif', 'avif converter', 'smallest image format'],
  wave: 1,
  steps: ['Drop one or more JPG photos.', 'AVIF is already picked. Set the quality.', 'Download each AVIF, or all of them as one zip.'],
  faq: [
    { q: 'Why does it take a few seconds per photo?', a: 'AVIF encoding does a lot of work to find the smallest file. It runs in a background worker in this tab, so the page stays usable while it works.' },
    { q: 'Can every app open AVIF?', a: 'Current versions of the major browsers can. Some older apps and upload forms cannot, so keep the JPG if you need to send it there.' },
    { q: 'Is the camera data kept?', a: 'No. Date, camera and location data are only copied when the output is JPG.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
