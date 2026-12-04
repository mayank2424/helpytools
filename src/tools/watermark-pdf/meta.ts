import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'watermark-pdf',
  added: '2026-12-02',
  name: 'Watermark PDF',
  category: 'pdf',
  summary: 'Stamp text like CONFIDENTIAL or your logo across PDF pages, centred or tiled, with your choice of opacity, size and angle.',
  keywords: ['watermark', 'stamp', 'confidential', 'draft', 'logo on pdf', 'overlay', 'brand', 'copy protection'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop one or more PDFs.', 'Type the watermark text or choose a PNG or JPG logo, then set size, opacity, angle and centred or tiled.', 'Press Add watermark and download the stamped PDFs.'],
  faq: [
    { q: 'Can someone remove the watermark?', a: 'It is drawn into the page content, not added as a removable comment, so it shows in every viewer and prints. A determined person with PDF editing software could still edit it out, as with any PDF watermark.' },
    { q: 'Does the text stay selectable underneath?', a: 'Yes. The watermark is drawn on top of the existing page, which keeps its text, links and quality.' },
    { q: 'Can I watermark only some pages?', a: 'Yes. Type the pages, for example 1-3,8, in the Pages box. Leave it empty for all pages.' },
  ],
};
