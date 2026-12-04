import type { ToolMeta } from '../../kit/types';

/**
 * Preset of Convert images: HEIC to PNG.
 */
export const meta: ToolMeta = {
  slug: 'heic-to-png',
  added: '2026-12-04',
  name: 'HEIC to PNG',
  category: 'image',
  base: 'convert-image',
  preset: { to: 'png', from: 'heic' },
  summary: 'Convert iPhone HEIC photos to PNG in bulk, decoded right in your browser, with no app or upload needed.',
  keywords: ['heic to png', 'heif to png', 'iphone photo to png', 'convert heic', 'open heic'],
  wave: 1,
  steps: ['Drop one or more HEIC or HEIF photos.', 'PNG is already picked, so just press Convert.', 'Download each PNG, or all of them as one zip.'],
  faq: [
    { q: 'How can a browser read HEIC?', a: 'HelpyTools decodes HEIC with a HEIF decoder that runs in this tab, so it works even where the browser cannot show HEIC itself.' },
    { q: 'Why is the PNG so large?', a: 'PNG stores every pixel without lossy compression, so a photo comes out many times larger than the HEIC. For sharing, HEIC to JPG makes a smaller file.' },
    { q: 'Is the camera data kept?', a: 'No. Date, camera and location data are not copied into the PNG.' },
    { q: 'Are my files uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab. Nothing leaves your device.' },
  ],
};
