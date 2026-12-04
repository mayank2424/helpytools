import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'protect-pdf',
  added: '2026-12-04',
  name: 'Protect PDF with a password',
  category: 'pdf',
  summary: 'Encrypt a PDF with a password to open it (AES-256), and optionally ask readers not to print, copy or edit it.',
  keywords: ['password', 'encrypt', 'lock pdf', 'secure', 'protect', 'aes', 'restrict printing', 'prevent copying', 'add password'],
  accepts: ['application/pdf', '.pdf'],
  outputs: ['application/pdf'],
  wave: 2,
  engine: { name: 'MuPDF', approxMB: 10.4 },
  steps: ['Download the MuPDF engine once, then drop one or more PDFs.', 'Type the password twice and untick anything readers should not do.', 'Press Protect PDF and download the encrypted copy.'],
  faq: [
    { q: 'How strong is the protection?', a: 'With AES-256 the page content is encrypted, and the only way in is the password. A long password that is not used anywhere else is the real safeguard, because short ones can be guessed by trying many.' },
    { q: 'Do the printing and copying limits really stop people?', a: 'Not fully. They are flags that apps such as Adobe Acrobat Reader follow, but some apps and browsers ignore them, and anyone who can open the file can take screenshots. Treat them as a polite request.' },
    { q: 'What if I forget the password?', a: 'HelpyTools cannot recover it, and nobody can without guessing it. Keep it in a password manager. Your original file is unchanged, so keep that too.' },
    { q: 'Is my password sent anywhere?', a: 'No. Encryption runs in your browser with MuPDF, and neither the file nor the password leaves your device.' },
  ],
};
