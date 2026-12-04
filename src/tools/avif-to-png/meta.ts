import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: AVIF to PNG.
 */
export const meta: ToolMeta = {
  slug: 'avif-to-png',
  added: '2026-12-04',
  name: 'AVIF to PNG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'png', from: 'avif' },
  summary: 'Convert AVIF images to PNG in bulk, keeping transparency, so any editor or app can open them.',
  keywords: ['avif to png', 'convert avif to png', 'avif converter', 'open avif', 'transparent png'],
  wave: 1,
  steps: ['Drop one or more AVIF files.', 'PNG is already picked, so just press Convert.', 'Download each PNG, or all of them as one zip.'],
  faq: [
    { q: 'Is transparency kept?', a: 'Yes. PNG supports transparency, so clear areas of the AVIF stay clear.' },
    { q: 'Why is the PNG so much bigger?', a: 'AVIF is one of the most compact formats, while PNG stores every pixel without lossy compression. Expect the PNG to be several times larger.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
