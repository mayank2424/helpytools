import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'add-days-to-date',
  added: '2026-12-02',
  name: 'Add days to a date',
  category: 'everyday',
  summary: 'Add or subtract days, weeks, months, years or business days from a date and see the exact date it lands on.',
  keywords: ['add days', 'subtract days', 'date plus days', 'days from today', 'business days from date', 'due date', 'deadline', 'date calculator', 'weeks from now'],
  wave: 1,
  steps: [
    'Pick a start date.',
    'Choose add or subtract, then the amount and the unit.',
    'Read the resulting date, its weekday and ISO week, or copy it.',
  ],
  faq: [
    { q: 'What happens when I add a month to 31 January?', a: 'The result moves to the last day of the shorter month, so 31 January plus 1 month is 28 February (29 February in a leap year). The page tells you when this happens.' },
    { q: 'How are business days counted?', a: 'Saturdays and Sundays are skipped, along with any holidays you list. Adding 1 business day to a Friday gives the next Monday.' },
    { q: 'Is the start date counted?', a: 'No. Adding 1 day to 2 December gives 3 December, the same as counting forward on a calendar.' },
  ],
};
