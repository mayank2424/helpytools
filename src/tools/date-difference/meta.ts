import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'date-difference',
  added: '2026-12-02',
  name: 'Date difference calculator',
  category: 'everyday',
  summary: 'Count the days between two dates, in years, months and days, weeks, and business days with your own holidays skipped.',
  keywords: ['days between dates', 'date calculator', 'how many days', 'business days', 'working days', 'days until', 'date duration', 'weeks between dates', 'countdown days'],
  wave: 1,
  steps: [
    'Pick a start date and an end date.',
    'Choose whether to count the end date, and add any holidays to skip.',
    'Read the days, the calendar breakdown and the business days, or copy the summary.',
  ],
  faq: [
    { q: 'Does it count the start and end dates?', a: 'By default it counts the days from the start date up to the end date, so 1 to 2 January is 1 day. Tick "Include the end date" to count both, which makes it 2 days.' },
    { q: 'What counts as a business day?', a: 'Monday to Friday. Saturdays and Sundays are skipped, and so are any holidays you list. Public holidays differ by country and region, so none are assumed.' },
    { q: 'How are months counted when months have different lengths?', a: 'Whole months are counted from the start date, and a day that does not exist in a shorter month moves to its last day. So 31 January to 28 February 2026 is 1 month.' },
    { q: 'Can daylight saving time change the answer?', a: 'No. The calculator works with calendar dates only, not times of day, so a clock change never adds or removes a day.' },
  ],
};
