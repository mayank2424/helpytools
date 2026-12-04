import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'loan-calculator',
  added: '2026-12-02',
  name: 'Loan calculator',
  category: 'everyday',
  summary: 'Work out the monthly payment (EMI) of a loan, the total interest, and a full amortisation schedule, in any currency.',
  keywords: ['emi calculator', 'loan', 'mortgage', 'monthly payment', 'home loan', 'car loan', 'amortization', 'amortisation schedule', 'interest', 'repayment'],
  wave: 1,
  steps: [
    'Type the loan amount, the yearly interest rate and the term.',
    'Pick a currency symbol and number style if you like.',
    'Read the monthly payment and totals, then browse or download the schedule.',
  ],
  faq: [
    { q: 'Which formula does it use?', a: 'The standard amortisation (EMI) formula: payment = P × r × (1 + r)^n / ((1 + r)^n - 1), where P is the amount, r the yearly rate divided by 12, and n the number of monthly payments. Each month the interest is charged on the remaining balance.' },
    { q: 'Why is the last payment a little different?', a: 'The monthly payment is rounded to the cent, so a few cents are left over or short by the end. The last payment is adjusted so the balance ends at exactly zero, as lenders do.' },
    { q: 'Will my bank’s figures match exactly?', a: 'They should be very close for a standard fixed rate loan. Fees, insurance, a different compounding rule or a different first payment date can change a lender’s numbers.' },
  ],
};
