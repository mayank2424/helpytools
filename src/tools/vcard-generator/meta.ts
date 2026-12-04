import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'vcard-generator',
  added: '2026-12-02',
  name: 'vCard generator',
  category: 'everyday',
  summary: 'Make a contact card (.vcf, vCard 3.0) and a QR code that adds you to someone\'s phone contacts in one scan.',
  keywords: ['vcard', 'vcf', 'contact card', 'business card qr', 'contact qr code', 'digital business card', 'add contact'],
  outputs: ['text/vcard', 'image/png'],
  wave: 1,
  steps: [
    'Fill in the details you want to share: name, phone, email, website, address.',
    'Check the live card text and the QR code.',
    'Download the .vcf file or the QR code as a PNG.',
  ],
  faq: [
    { q: 'Which apps open a .vcf file?', a: 'Apple Contacts, Google Contacts, Outlook and most phones import vCard files. This tool writes vCard 3.0, the version with the widest support.' },
    { q: 'Why does the QR code say there is too much text?', a: 'A QR code holds at most about 2,300 bytes of text at the error correction level used here. Shorten the note or address, or share the .vcf file instead.' },
    { q: 'Are my details stored?', a: 'No. Everything is built in your browser and nothing is saved or sent.' },
  ],
};
