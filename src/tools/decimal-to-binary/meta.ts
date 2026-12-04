import type { ToolMeta } from '../../kit/types';

/** Preset of Number base converter: decimal input, aimed at the binary result. */
export const meta: ToolMeta = {
  slug: 'decimal-to-binary',
  added: '2026-12-04',
  name: 'Decimal to binary',
  category: 'dev',
  base: 'number-base-converter',
  preset: { from: 10, value: '42' },
  summary: 'Convert decimal numbers of any size to binary, with optional 4 bit grouping and the bit length shown.',
  keywords: ['decimal to binary', 'dec to bin', 'number to binary', 'convert to binary', 'base 10 to base 2', 'integer to binary'],
  wave: 1,
  steps: ['Decimal is already picked as the input. Type your number over the example.', 'Read the binary line, and tick Group digits to split it into groups of 4 bits.', 'Copy the binary value.'],
  faq: [
    { q: 'How is decimal turned into binary?', a: 'Keep dividing by 2 and note the remainders, then read them bottom to top. 42 gives 101010.' },
    { q: 'How many bits does my number need?', a: 'The page shows the bit length under the results. 255 needs 8 bits and 256 needs 9.' },
    { q: 'Can it convert huge numbers?', a: 'Yes. It uses BigInt, so numbers far beyond 2 to the power of 53 convert exactly.' },
  ],
};
