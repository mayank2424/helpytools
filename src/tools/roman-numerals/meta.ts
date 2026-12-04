import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'roman-numerals',
  added: '2026-12-02',
  name: 'Roman numeral converter',
  category: 'everyday',
  summary: 'Convert numbers to Roman numerals and back from 1 to 3999, with each numeral checked and broken down into its parts.',
  keywords: ['roman numerals', 'roman numeral converter', 'year in roman numerals', 'mmxxvi', 'numbers to roman', 'roman to number', 'tattoo date', 'super bowl numbers'],
  wave: 1,
  steps: [
    'Type a number such as 2026, or a numeral such as MMXXVI.',
    'The converter works out which way to go and shows the answer straight away.',
    'Check how it adds up, then copy the result.',
  ],
  faq: [
    { q: 'Why does it stop at 3999?', a: 'Standard Roman numerals use M for 1000 and allow it at most three times, so MMMCMXCIX (3999) is the largest. Larger numbers used extra marks such as a bar over a letter, which have no single agreed form.' },
    { q: 'Why is IIII marked as not standard?', a: 'The standard form writes 4 as IV, using subtraction. IIII does appear on some clock faces, so the converter tells you what it would mean and suggests the standard form.' },
    { q: 'Is there a Roman numeral for zero?', a: 'No. Roman numerals have no symbol for zero, so the converter starts at 1.' },
  ],
};
