import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'age-calculator',
  added: '2026-12-02',
  name: 'Age calculator',
  category: 'everyday',
  summary: 'Work out an exact age in years, months and days, the weekday someone was born on, and how long until the next birthday.',
  keywords: ['age', 'how old am i', 'birthday', 'date of birth', 'age in days', 'next birthday', 'day i was born', 'birth day of week'],
  wave: 1,
  steps: [
    'Enter the date of birth.',
    'Keep today as the age date, or pick another date.',
    'Read the exact age, the weekday of birth and the days until the next birthday.',
  ],
  faq: [
    { q: 'How is the exact age counted?', a: 'Whole years first, then whole months, then the days left over, counting from the date of birth. If a birthday falls on a day a month does not have, it moves to that month’s last day.' },
    { q: 'What about people born on 29 February?', a: 'In years without a 29 February the birthday is counted on 28 February. Some countries use 1 March for legal purposes, so check local rules for anything official.' },
    { q: 'Is the date of birth stored or sent anywhere?', a: 'No. Everything is worked out in this page and nothing is saved or sent.' },
  ],
};
