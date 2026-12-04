import type { ToolMeta } from '../../kit/types';

/** Preset of Number base converter: hex input. */
export const meta: ToolMeta = {
  slug: 'hex-to-decimal',
  added: '2026-12-04',
  name: 'Hex to decimal',
  category: 'dev',
  base: 'number-base-converter',
  preset: { from: 16, value: 'FF' },
  summary: 'Convert hexadecimal numbers to decimal exactly, with binary and octal alongside, for colours, memory addresses and IDs.',
  keywords: ['hex to decimal', 'hexadecimal to decimal', 'hex converter', 'hex to dec', 'base 16 to base 10', '0x to decimal'],
  wave: 1,
  steps: ['Hex is already picked as the input. Replace the example with your value.', 'Read the decimal value, plus binary and octal.', 'Copy any line you need.'],
  faq: [
    { q: 'How does hex to decimal work?', a: 'Each hex digit is a power of 16, and the letters A to F stand for 10 to 15. FF is 15 times 16 plus 15, which is 255.' },
    { q: 'Can I paste a value starting with 0x?', a: 'Yes. A 0x prefix is accepted, and so are underscores or spaces between digit groups.' },
    { q: 'Are upper and lower case letters the same?', a: 'Yes. ff and FF are the same number. Tick or untick Uppercase hex to choose how hex results are written.' },
  ],
};
