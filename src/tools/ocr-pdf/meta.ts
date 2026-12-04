import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'ocr-pdf',
  added: '2026-12-04',
  name: 'OCR PDF',
  category: 'pdf',
  summary: 'Turn a scanned PDF into a searchable one: Tesseract reads each page and adds an invisible text layer, plus a plain text copy.',
  keywords: ['ocr', 'scanned pdf', 'searchable pdf', 'text recognition', 'scan to text', 'image to text', 'tesseract', 'copy text from scan', 'extract text'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf', 'text/plain'],
  wave: 2,
  engine: { name: 'Tesseract OCR', approxMB: 6.6 },
  steps: ['Download the OCR engine once, then drop a scanned PDF.', 'Choose whether to skip pages that already have text.', 'Press Make searchable, watch each page being read, and download the PDF and text.'],
  faq: [
    { q: 'Does the scan change?', a: 'No. The pages look exactly the same. The recognised words are added as invisible text in the right places, so you can search, select and copy them.' },
    { q: 'Which languages work?', a: 'English, with the Tesseract English model bundled with HelpyTools. Other languages are not available yet.' },
    { q: 'How accurate is it?', a: 'Clean, straight scans at 200 dpi or more usually read well. Handwriting, very small print, low contrast and skewed pages read poorly. Check important numbers by eye.' },
    { q: 'Is anything uploaded?', a: 'No. Tesseract runs in your browser as WebAssembly, and the model is downloaded once from HelpyTools itself.' },
  ],
};
