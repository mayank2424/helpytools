import type { ToolMeta } from '../../kit/types';

/** Preset of Number base converter: binary input. */
export const meta: ToolMeta = {
  slug: 'binary-to-decimal',
  added: '2026-12-04',
  name: 'Binary to decimal',
  category: 'dev',
  base: 'number-base-converter',
  preset: { from: 2, value: '101010' },
  summary: 'Convert binary numbers of any length to decimal, with hex and octal shown too, exactly and as you type.',
  keywords: ['binary to decimal', 'binary converter', 'bin to dec', 'convert binary', 'base 2 to base 10', 'binary number to decimal'],
  wave: 1,
  steps: ['Binary is already picked as the input. Replace the example with your number.', 'Read the decimal value, plus hex and octal.', 'Copy any line you need.'],
  faq: [
    { q: 'How does binary to decimal work?', a: 'Each digit is a power of 2, counted from the right: 1, 2, 4, 8 and so on. Add up the powers where the digit is 1. 101010 is 32 + 8 + 2 = 42.' },
    { q: 'Is there a length limit?', a: 'No practical one. Numbers are handled as BigInt, so very long binary strings convert exactly instead of being rounded.' },
    { q: 'Does it handle negative numbers?', a: 'A leading minus sign is kept. Two\'s complement bit patterns are read as plain positive numbers.' },
  ],
};
