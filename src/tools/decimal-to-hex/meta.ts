import type { ToolMeta } from '../../kit/types';

/** Preset of Number base converter: decimal input, aimed at the hex result. */
export const meta: ToolMeta = {
  slug: 'decimal-to-hex',
  added: '2026-12-04',
  name: 'Decimal to hex',
  category: 'dev',
  base: 'number-base-converter',
  preset: { from: 10, value: '255' },
  summary: 'Convert decimal numbers of any size to hexadecimal, in upper or lower case, with binary and octal shown too.',
  keywords: ['decimal to hex', 'decimal to hexadecimal', 'dec to hex', 'number to hex', 'base 10 to base 16', 'int to hex'],
  wave: 1,
  steps: ['Decimal is already picked as the input. Type your number over the example.', 'Read the hexadecimal line, in upper or lower case.', 'Copy the hex value.'],
  faq: [
    { q: 'How is decimal turned into hex?', a: 'Keep dividing by 16 and note the remainders, writing 10 to 15 as A to F, then read them bottom to top. 255 gives FF.' },
    { q: 'Does it add a 0x prefix?', a: 'No, it shows the plain digits so you can paste them anywhere. Add 0x yourself if your code needs it.' },
    { q: 'Can it convert huge numbers?', a: 'Yes. It uses BigInt, so large values convert exactly instead of being rounded.' },
  ],
};
