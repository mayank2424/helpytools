import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'blur-image',
  added: '2026-12-04',
  name: 'Blur or pixelate part of an image',
  category: 'image',
  summary: 'Hide faces, names, number plates or screen details by blurring or pixelating the areas you drag over, so the original pixels are not in the saved file.',
  keywords: ['blur', 'pixelate', 'censor', 'redact', 'hide face', 'blur face', 'number plate', 'license plate', 'mosaic', 'anonymize', 'hide text in screenshot', 'privacy'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg', '.jxl'],
  outputs: ['image/jpeg', 'image/png', 'image/webp'],
  wave: 1,
  steps: ['Drop one or more images.', 'Drag over each thing to hide. Drag an area to move it; pick blur or pixelate and the strength.', 'Save. Each image keeps its size and format, with the areas replaced.'],
  faq: [
    { q: 'Can someone undo the blur?', a: 'The area is first rebuilt from blocks of one averaged colour each, then smoothed for blur. Detail smaller than a block is not in the file, so there is nothing to sharpen back. Use a higher strength for small text.' },
    { q: 'Is blur or pixelate safer?', a: 'Both start from the same averaged blocks. Pixelate shows the blocks; blur smooths them so the result looks softer. For short text, such as a password or a number, a solid strength of 60 or more is a good habit.' },
    { q: 'Does it keep the photo size and format?', a: 'Yes, unless you pick another format. Only the areas you mark change; HEIC and other formats the browser cannot write are saved as JPG or PNG.' },
  ],
};
