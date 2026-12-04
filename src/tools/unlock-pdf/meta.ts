import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'unlock-pdf',
  added: '2026-12-04',
  name: 'Unlock PDF',
  category: 'pdf',
  summary: 'Remove the password from a PDF you can open, so the saved copy opens without it, or lift its print and copy limits with the owner password.',
  keywords: ['unlock', 'remove password', 'decrypt', 'unprotect', 'pdf password', 'remove restrictions', 'owner password', 'open password'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 2,
  engine: { name: 'MuPDF', approxMB: 10.4 },
  steps: ['Download the MuPDF engine once, then drop the protected PDF.', 'Type its password.', 'Press Unlock PDF and download the copy without the password.'],
  faq: [
    { q: 'Can it unlock a PDF if I forgot the password?', a: 'No. It needs the right password, and it does not guess or crack passwords. A wrong password shows an error and nothing is saved.' },
    { q: 'Which password do I need?', a: 'For a PDF that asks for a password when you open it, that open password. For a PDF that opens freely but blocks printing or copying, the separate permissions (owner) password set by whoever made it.' },
    { q: 'Does removing the password also remove the limits?', a: 'Yes. In the PDF format, printing and copying limits only exist inside the encryption, so a copy saved without encryption has no limits.' },
    { q: 'Is the password or file uploaded?', a: 'No. MuPDF checks the password and decrypts the file in your browser.' },
  ],
};
