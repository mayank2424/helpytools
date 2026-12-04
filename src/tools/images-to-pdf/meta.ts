import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'images-to-pdf',
  added: '2026-12-02',
  name: 'Images to PDF',
  category: 'pdf',
  summary: 'Put JPG, PNG, WebP, GIF or BMP images into one PDF, one per page, with A4, Letter or fit-to-image pages and margins.',
  keywords: ['jpg to pdf', 'png to pdf', 'image to pdf', 'photos to pdf', 'webp to pdf', 'scan to pdf', 'pictures', 'combine images'],
  accepts: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop your images. Drag them, or use the arrow keys on each one, to set the page order.', 'Pick the page size, orientation and margin.', 'Press Make PDF and download it.'],
  faq: [
    { q: 'Are JPG photos recompressed?', a: 'No. JPG files go into the PDF as they are, so there is no quality loss. PNG stays lossless. WebP, GIF and BMP are converted to PNG or JPG first, since PDF cannot hold them directly.' },
    { q: 'Can I use HEIC photos from an iPhone?', a: 'Not here. Convert them to JPG first with a HEIC converter, then drop the JPGs in.' },
    { q: 'Are sideways phone photos fixed?', a: 'Yes. JPG files that carry a rotation flag are turned upright before they go into the PDF.' },
  ],
};
