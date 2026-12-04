import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'barcode-generator',
  added: '2026-12-04',
  name: 'Barcode generator',
  category: 'dev',
  summary: 'Make a barcode from text or numbers: Code 128 for labels, asset tags and tickets, or EAN-13 and UPC-A for products. Download it as a sharp PNG or SVG.',
  keywords: ['barcode generator', 'make a barcode', 'code 128 generator', 'ean 13 generator', 'upc generator', 'upc a barcode', 'product barcode', 'barcode maker', 'print barcode labels', 'free barcode'],
  outputs: ['image/png'],
  wave: 1,
  steps: [
    'Pick the barcode type and type what it should say.',
    'Adjust the bar width, the height and whether the text shows underneath.',
    'Download the barcode as a PNG or an SVG.',
  ],
  faq: [
    { q: 'Which type should I pick?', a: 'Code 128 holds letters, digits and symbols, so it suits labels, asset tags, shelf codes and tickets. EAN-13 and UPC-A are the number only codes printed on retail products.' },
    { q: 'Can I use this for a product I sell in shops?', a: 'The picture will scan, but shops expect the number itself to be registered to your company. Numbers for retail are issued by GS1, so get your number there first and then type it in here.' },
    { q: 'What is the check digit?', a: 'The last digit of an EAN or UPC number is worked out from the others so a scanner can catch a misread. Type the number without it and the tool adds it, or type the whole number and the tool checks it.' },
    { q: 'How should I print it?', a: 'Use the SVG for print so the bars stay sharp, keep the white margin on both sides, and print dark bars on a light background. Test with a scanner or a phone before printing many.' },
  ],
};
