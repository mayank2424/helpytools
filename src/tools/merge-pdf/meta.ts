import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'merge-pdf',
  added: '2026-12-02',
  name: 'Merge PDFs',
  category: 'pdf',
  summary: 'Combine several PDFs into one file in the order you choose, with page previews and optional page ranges per file.',
  keywords: ['merge', 'combine', 'join', 'append', 'concatenate', 'pdf merger', 'put together', 'bind'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: [
    'Drop two or more PDFs. Each one shows its pages so you can check it is the right file.',
    'Put them in order by dragging, or with the arrow buttons. Limit a file to some pages if you like, for example 1-3,7.',
    'Press Merge PDFs and download one combined PDF.',
  ],
  faq: [
    { q: 'Are my files uploaded to merge them?', a: 'No. The PDFs are read and joined by code running in this tab, in a background worker. Nothing leaves your device.' },
    { q: 'Do links, bookmarks and form fields survive?', a: 'Page content, links and annotations are kept. The bookmark outline of each file and form fields that need the original form are not carried over.' },
    { q: 'Can I merge password protected PDFs?', a: 'Not directly. Remove the password with Unlock PDF first (you need to know it), then merge the unlocked copy.' },
  ],
};
