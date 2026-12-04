import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'convert-image',
  added: '2026-12-02',
  name: 'Convert images',
  category: 'image',
  summary: 'Convert photos and graphics between JPG, PNG, WebP, AVIF, GIF, BMP, ICO and JPEG XL, including HEIC, TIFF and SVG input, in bulk.',
  keywords: ['convert', 'image converter', 'png to jpg', 'jpg to png', 'webp to jpg', 'jpg to webp', 'avif', 'heic', 'tiff', 'svg to png', 'ico', 'bmp', 'jpeg xl', 'jxl', 'format'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.ico', '.jxl', '.heic', '.heif', '.tif', '.tiff', '.svg'],
  outputs: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/bmp', 'image/x-icon', 'image/jxl'],
  wave: 1,
  steps: ['Drop one or more images in any common format.', 'Pick the format you want and, for JPG, WebP, AVIF or JPEG XL, a quality.', 'Download each file, or all of them as one zip.'],
  faq: [
    { q: 'Which formats can it read?', a: 'JPG, PNG, WebP, AVIF, GIF (the first frame), BMP, ICO, JPEG XL, HEIC and HEIF, SVG, and 8-bit TIFF files. Safari can also open TIFF files that use other compressions.' },
    { q: 'What happens to transparency when I convert to JPG or BMP?', a: 'Those formats have no transparency, so transparent areas are filled with the background colour you choose (white by default).' },
    { q: 'What sizes go into an ICO file?', a: 'The image is centred on a square and saved at 16, 32, 48, 64, 128 and 256 pixels, skipping sizes larger than the original.' },
    { q: 'Are my photos uploaded?', a: 'No. Every file is decoded and encoded by code running in this tab, in a background worker. Nothing leaves your device.' },
  ],
};
