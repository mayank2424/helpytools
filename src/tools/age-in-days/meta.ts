import type { ToolMeta } from '../../kit/types';

/** Preset of Age calculator: leads with the age in days. */
export const meta: ToolMeta = {
  slug: 'age-in-days',
  added: '2026-12-04',
  name: 'Age in days calculator',
  category: 'everyday',
  base: 'age-calculator',
  preset: { lead: 'days' },
  summary: 'Find out exactly how many days old you are, plus your age in years, months and weeks, from your date of birth.',
  keywords: ['age in days', 'how many days old am i', 'days since birth', 'days alive', 'age in weeks', 'birthday day count'],
  wave: 1,
  steps: ['Pick your date of birth.', 'Leave the age date as today, or pick another day.', 'Read your age in days, with years, months and weeks below.'],
  faq: [
    { q: 'Does it count leap days?', a: 'Yes. It counts the actual calendar days between the two dates, so every 29 February in between is included.' },
    { q: 'Is the birth day itself counted?', a: 'The count is the number of days from the date of birth to the age date. On the day you are born the answer is 0 days, and the next day it is 1.' },
    { q: 'Is my date of birth saved or sent?', a: 'No. Everything is worked out in this page and nothing is stored or sent.' },
  ],
};
