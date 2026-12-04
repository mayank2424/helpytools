import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'number-base-converter',
  added: '2026-12-02',
  name: 'Number base converter',
  category: 'dev',
  summary: 'Convert whole numbers of any length between binary, octal, decimal, hex and any base from 2 to 36, without losing precision.',
  keywords: ['binary to decimal', 'decimal to binary', 'hex to decimal', 'decimal to hex', 'base converter', 'radix', 'octal', 'base 36', 'binary converter', 'hex converter'],
  wave: 1,
  steps: [
    'Type a number and pick the base it is written in. Prefixes like 0x and 0b work too.',
    'Read it in binary, octal, decimal, hex and a base of your choice.',
    'Copy any result. Grouping and uppercase hex are optional.',
  ],
  faq: [
    { q: 'How big can the number be?', a: 'Up to 20,000 digits. The conversion uses BigInt, so large values such as 64 bit IDs keep every digit instead of being rounded.' },
    { q: 'Does it handle negative numbers?', a: 'Yes, with a minus sign, which is kept in every base. It does not show two\'s complement, because that depends on a fixed bit width.' },
    { q: 'What digits do bases above 10 use?', a: 'The letters a to z after 0 to 9, so base 16 uses 0 to f and base 36 uses 0 to z. Letters are read in either case.' },
  ],
};
