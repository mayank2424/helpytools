import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'sign-pdf',
  added: '2026-12-02',
  name: 'Sign PDF',
  category: 'pdf',
  summary: 'Draw, type or upload your signature, then place, move and resize it on any page of a PDF, with an optional date stamp.',
  keywords: ['sign', 'signature', 'esign', 'sign pdf', 'initials', 'draw signature', 'fill and sign', 'autograph', 'date stamp'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 1,
  steps: ['Drop the PDF you need to sign.', 'Draw your signature, type your name, or upload a picture of it, then press Place on this page. Drag it into position and resize it from the corner. Add as many as you need.', 'Press Save signed PDF and download it.'],
  faq: [
    { q: 'Is this a legally binding e-signature?', a: 'It places a picture of your signature on the page, like signing a printout. Whether that is enough depends on who asked for it. It is not a cryptographic digital signature with a certificate.' },
    { q: 'How does the typed signature look?', a: 'Your name is set in this site\'s own typeface with a slant, so it reads as a signature without downloading extra fonts. Drawing it gives a more personal result.' },
    { q: 'Is my signature saved or uploaded?', a: 'No. It exists only in this tab while you work and is gone when you close it. Nothing is uploaded.' },
    { q: 'Can I place it with the keyboard?', a: 'Yes. Tab to a placed signature and use the arrow keys to move it, Shift with the arrow keys to resize it, and Delete to remove it.' },
  ],
};
