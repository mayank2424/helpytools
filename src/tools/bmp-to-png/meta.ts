import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: BMP to PNG.
 */
export const meta: ToolMeta = {
  slug: 'bmp-to-png',
  added: '2026-12-04',
  name: 'BMP to PNG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'png', from: 'bmp' },
  summary: 'Convert old BMP bitmaps to PNG in bulk, with no quality loss and usually a much smaller file.',
  keywords: ['bmp to png', 'bitmap to png', 'convert bmp', 'bmp converter', 'open bmp'],
  wave: 1,
  steps: ['Drop one or more BMP files.', 'PNG is already picked, so just press Convert.', 'Download each PNG, or all of them as one zip.'],
  faq: [
    { q: 'Will the picture change?', a: 'No. PNG compression is lossless, so every pixel of the BMP is kept exactly.' },
    { q: 'Why is the PNG smaller?', a: 'Most BMP files store every pixel with no compression at all. PNG packs the same pixels without losing any, so the file usually shrinks a lot.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
