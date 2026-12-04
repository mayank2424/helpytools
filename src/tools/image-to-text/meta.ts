import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'image-to-text',
  added: '2026-12-04',
  name: 'Image to text (OCR)',
  category: 'image',
  summary: 'Pull printed text out of screenshots, photos and scans with Tesseract OCR running in your browser, with a confidence score for each image.',
  keywords: ['ocr', 'image to text', 'extract text from image', 'screenshot to text', 'photo to text', 'picture to text', 'copy text from image', 'tesseract', 'scan to text', 'text recognition', 'jpg to text', 'png to text'],
  accepts: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'],
  outputs: ['text/plain'],
  wave: 2,
  engine: { name: 'Tesseract OCR', approxMB: 7 },
  steps: ['Drop one or more images, or paste a screenshot with Ctrl+V or Cmd+V.', 'Download the OCR engine once (about 7 MB). Each image is read in turn.', 'Copy the text, or download it as .txt files.'],
  faq: [
    { q: 'Which languages does it read?', a: 'English. The English model for Tesseract is part of the 7 MB download, so it works offline after the first time.' },
    { q: 'What does the confidence number mean?', a: 'It is Tesseract\'s own average certainty for the words it found, from 0 to 100. Clean screenshots usually score high. A low score means the picture is blurry, tilted, small or has little text, so check the result.' },
    { q: 'Does it read handwriting?', a: 'Not well. Tesseract is built for printed text. Handwriting usually comes out wrong or not at all.' },
    { q: 'Are my images uploaded?', a: 'No. The text is read on your device, and the images never leave your browser.' },
  ],
};
