import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'number-to-words',
  added: '2026-12-02',
  name: 'Number to words',
  category: 'everyday',
  summary: 'Spell out numbers in English words, as ordinals, in Indian lakh and crore numbering, and as cheque wording in rupees, dollars and more.',
  keywords: ['number to words', 'spell number', 'amount in words', 'cheque writing', 'check writing', 'lakh', 'crore', 'ordinal', 'rupees in words', 'numbers in english'],
  wave: 1,
  steps: [
    'Type a number, with decimals if needed.',
    'Choose British "and" if you prefer it, and a currency for cheque wording.',
    'Copy the words you need: plain, ordinal, Indian numbering or cheque style.',
  ],
  faq: [
    { q: 'How are lakh and crore counted?', a: 'In Indian numbering, 1 lakh is 1,00,000 (one hundred thousand) and 1 crore is 1,00,00,000 (ten million). Digits are grouped as 12,34,567 instead of 1,234,567.' },
    { q: 'How should I write the amount on a cheque?', a: 'Indian cheques usually read like "Rupees Five Thousand Only". US checks often write the cents as a fraction, such as "One Thousand Two Hundred Thirty-Four and 56/100". Your bank’s own guidance comes first.' },
    { q: 'How big a number can it spell?', a: 'Up to 21 digits before the decimal point, which reaches the quintillions in international numbering. Decimals are read digit by digit, such as "point zero five".' },
  ],
};
