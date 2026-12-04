import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'crop-pdf',
  added: '2026-12-02',
  name: 'Crop PDF',
  category: 'pdf',
  summary: 'Trim the margins of PDF pages by dragging a crop frame on the page or typing margins, for every page or just some.',
  keywords: ['crop', 'trim', 'margins', 'cut edges', 'crop box', 'remove white space', 'resize page'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop a PDF.', 'Drag the frame or its corner on the preview, or type the margins in millimetres. Choose all pages, this page or a range.', 'Press Crop PDF and download the result.'],
  faq: [
    { q: 'Is the cropped part deleted?', a: 'No. Cropping sets the visible area of the page (the crop box), which is how PDF readers and printers decide what to show. The hidden part is still in the file and can be restored by editing the crop box.' },
    { q: 'Can I crop pages differently?', a: 'Crop one set of pages, download, then drop the result back in and crop other pages with different margins.' },
  ],
};
