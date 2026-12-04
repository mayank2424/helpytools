import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'tip-calculator',
  added: '2026-12-02',
  name: 'Tip calculator',
  category: 'everyday',
  summary: 'Work out the tip and split the bill between friends, with optional rounding so everyone pays a whole amount.',
  keywords: ['tip', 'gratuity', 'split the bill', 'bill splitter', 'restaurant tip', 'how much to tip', 'service charge', 'split check'],
  wave: 1,
  steps: [
    'Type the bill amount and pick a tip percentage.',
    'Set how many people are splitting it, and a rounding rule if you want one.',
    'Read what each person pays, or print a statement for the group chat.',
  ],
  faq: [
    { q: 'What if the bill does not split evenly?', a: 'Amounts are worked out in whole cents, so nothing is lost. When the total cannot be divided exactly, the page tells you how many people pay one cent less.' },
    { q: 'How does rounding work?', a: 'You can round the tip up to a whole amount, or round each person’s share up to a whole amount. Either way the extra goes to the tip, and the page shows the tip rate that results.' },
    { q: 'How much should I tip?', a: 'It depends on the country and the place. Some countries add a service charge to the bill and others expect no tip at all, so check local custom. The presets are just quick choices.' },
  ],
};
