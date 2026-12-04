import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: JPG to WebP.
 */
export const meta: ToolMeta = {
  slug: 'jpg-to-webp',
  added: '2026-12-04',
  name: 'JPG to WebP',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'webp', from: 'jpeg' },
  summary: 'Convert JPG photos to WebP in bulk for lighter web pages, with a quality slider or lossless mode, right in your browser.',
  keywords: ['jpg to webp', 'jpeg to webp', 'convert to webp', 'webp converter', 'images for website'],
  wave: 1,
  steps: ['Drop one or more JPG photos.', 'WebP is already picked. Set the quality, or tick Lossless.', 'Download each WebP, or all of them as one zip.'],
  faq: [
    { q: 'Why use WebP instead of JPG?', a: 'WebP files are often smaller than JPG at a similar look, which makes web pages load faster. Every current major browser can show them.' },
    { q: 'Is the camera data kept?', a: 'No. Date, camera and location data are only copied when the output is JPG. The WebP holds just the picture.' },
    { q: 'What does Lossless do?', a: 'It stores the decoded pixels exactly. Starting from a JPG, that usually makes a bigger file than the JPG itself, so leave it off for photos.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
