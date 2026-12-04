import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: TIFF to JPG.
 */
export const meta: ToolMeta = {
  slug: 'tiff-to-jpg',
  added: '2026-12-04',
  name: 'TIFF to JPG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'jpeg', from: 'tiff' },
  summary: 'Convert TIFF scans and exports to JPG in bulk, with a quality slider, so they are small enough to email or upload.',
  keywords: ['tiff to jpg', 'tif to jpg', 'tiff to jpeg', 'convert tiff', 'scan to jpg'],
  wave: 1,
  steps: ['Drop one or more TIFF files.', 'JPG is already picked. Set the quality.', 'Download each JPG, or all of them as one zip.'],
  faq: [
    { q: 'Which TIFF files work?', a: '8-bit TIFF files work in every browser. Safari can also open TIFF files that use other compressions, because it reads TIFF itself.' },
    { q: 'What happens to transparent areas?', a: 'JPG has no transparency, so they are filled with the background colour you pick, white unless you change it.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
