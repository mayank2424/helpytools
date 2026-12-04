import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'time-zone-converter',
  added: '2026-12-02',
  name: 'Time zone converter',
  category: 'everyday',
  summary: 'Convert a date and time between cities and IANA time zones, with UTC offsets and daylight saving time shown for each place.',
  keywords: ['time zone', 'timezone', 'convert time', 'utc', 'gmt', 'ist to est', 'pst to ist', 'dst', 'daylight saving', 'city time', 'what time is it in'],
  wave: 1,
  steps: [
    'Pick the date and time, and the time zone it is in.',
    'Add the cities or time zones you want to compare.',
    'Read the local time, offset and daylight saving state for each, or copy them all.',
  ],
  faq: [
    { q: 'Does it handle daylight saving time?', a: 'Yes. It uses your browser’s built in time zone database (the IANA database), so offsets and daylight saving changes are worked out for the exact date you pick, not just for today.' },
    { q: 'What happens with a time that is skipped when clocks go forward?', a: 'When clocks spring forward, a local time such as 2:30 does not exist that night. The converter moves it forward by the gap (to 3:30), which is how calendar apps treat it. A time that happens twice when clocks go back uses the first one.' },
    { q: 'Is my list of places saved?', a: 'Yes, in this browser only (local storage). Nothing is sent anywhere.' },
  ],
};
