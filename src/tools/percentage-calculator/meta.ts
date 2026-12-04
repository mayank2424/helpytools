import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'percentage-calculator',
  added: '2026-12-02',
  name: 'Percentage calculator',
  category: 'everyday',
  summary: 'Work out X% of Y, what percent one number is of another, percentage change, and the value before a percentage was added or taken off.',
  keywords: ['percent', 'percentage', 'percent of', 'percent change', 'percentage increase', 'percentage decrease', 'reverse percentage', 'remove vat', 'markup', 'what percent'],
  wave: 1,
  steps: [
    'Pick the question that matches yours.',
    'Type the two numbers. The answer updates as you type.',
    'Copy the answer, and check the working shown under it.',
  ],
  faq: [
    { q: 'How do I remove tax or VAT from a price?', a: 'Use "Value before a P% change". Type the price with tax and the tax rate: 118 with 18% gives 100. Taking 18% off 118 would give the wrong answer (96.76).' },
    { q: 'How is percentage change worked out?', a: 'The difference divided by the starting value, times 100. Going from 80 to 100 is +25%, but going back from 100 to 80 is -20%, because the starting value is different.' },
    { q: 'Why does a change from 0 have no answer?', a: 'Percentage change divides by the starting value, and dividing by zero has no answer. The calculator says so instead of showing a misleading number.' },
  ],
};
