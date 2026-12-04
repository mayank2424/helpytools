import type { ToolMeta } from '../../kit/types';

/** Preset of Convert images: JPG in, PNG out. */
export const meta: ToolMeta = {
  slug: 'jpg-to-png',
  added: '2026-12-04',
  name: 'JPG to PNG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'png' },
  summary: 'Turn JPG photos into PNG files in bulk, with no quality loss from here on, right in your browser.',
  keywords: ['jpg to png', 'jpeg to png', 'convert jpg', 'png converter', 'save as png'],
  wave: 1,
  steps: ['Drop one or more JPG files.', 'PNG is already picked as the output, so just press Convert.', 'Download each PNG, or all of them as one zip.'],
  faq: [
    { q: 'Does converting JPG to PNG make the picture better?', a: 'No. The PNG keeps exactly what is in the JPG, including any JPG blur or blocks. What it stops is further loss: editing and saving a PNG again does not lower its quality.' },
    { q: 'Why is the PNG bigger than the JPG?', a: 'PNG stores every pixel without lossy compression, so photos usually come out several times larger. For photos you share, JPG or WebP is often the better choice.' },
    { q: 'Can I get a transparent background?', a: 'A JPG has no transparency, so the PNG will not either. To cut out the background, use Remove background, which saves a transparent PNG.' },
    { q: 'Are my photos uploaded?', a: 'No. Every file is converted by code running in this tab. Nothing leaves your device.' },
  ],
};
