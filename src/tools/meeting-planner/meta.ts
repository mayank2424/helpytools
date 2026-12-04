import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'meeting-planner',
  added: '2026-12-02',
  name: 'Meeting planner',
  category: 'everyday',
  summary: 'Find a meeting time across 2 to 6 time zones with an hour by hour grid that highlights when everyone is in working hours.',
  keywords: ['meeting planner', 'time zone meeting', 'best time to meet', 'schedule across time zones', 'working hours overlap', 'remote team', 'call time', 'meeting scheduler'],
  wave: 1,
  steps: [
    'Add the places joining the meeting. The first one is the base for the date.',
    'Pick the date and the working hours to respect.',
    'Read the highlighted hours where everyone is free, then copy the summary.',
  ],
  faq: [
    { q: 'How is the overlap decided?', a: 'An hour counts when it sits entirely inside the working hours you set in every place, and on a weekday there if "Weekdays only" is ticked. Places with half hour offsets, such as India, need the whole hour inside their working hours.' },
    { q: 'Does it account for daylight saving time?', a: 'Yes, for the exact date you pick. Clocks change on different dates around the world, so the overlap between two cities can shift by an hour for a few weeks in spring and autumn.' },
    { q: 'What if no hour works?', a: 'The summary says so and tells you the most places that can make it at once. Try widening the working hours or unticking "Weekdays only".' },
  ],
};
