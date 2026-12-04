import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'discount-calculator',
  added: '2026-12-02',
  name: 'Discount calculator',
  category: 'everyday',
  summary: 'Find the price after a discount, stack several discounts the way shops apply them, add tax, and see exactly how much you save.',
  keywords: ['discount', 'sale price', 'percent off', 'price after discount', 'stacked discount', 'coupon', 'savings', 'markdown', 'black friday'],
  wave: 1,
  steps: [
    'Type the original price.',
    'Add one or more discounts, as a percentage or an amount, and tax if it applies.',
    'Read the final price and your savings, or print a statement.',
  ],
  faq: [
    { q: 'Is 20% off then another 10% off the same as 30% off?', a: 'No. The second discount applies to the already reduced price, so 20% then 10% takes 28% off in total. The calculator shows each step.' },
    { q: 'Is tax added before or after the discount?', a: 'Here it is added after the discounts, which is how sales tax usually works at the till. If your price already includes tax, leave the tax box empty.' },
    { q: 'Can a discount make the price negative?', a: 'No. An amount off larger than the remaining price brings it to zero, never below.' },
  ],
};
