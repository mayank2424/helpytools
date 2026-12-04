import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'world-clock',
  added: '2026-12-02',
  name: 'World clock',
  category: 'everyday',
  summary: 'Keep live clocks for the cities you care about, with offsets from your time, daylight saving state and office hours at a glance.',
  keywords: ['world clock', 'time in', 'current time', 'clocks', 'time zones', 'what time is it', 'international time', 'live clock'],
  wave: 1,
  steps: [
    'Add the cities or time zones you want to watch.',
    'Read each clock, its offset from your time and whether it is office hours there.',
    'Come back any time: your clocks are saved in this browser.',
  ],
  faq: [
    { q: 'Where does the time come from?', a: 'From your device’s clock, converted with your browser’s built in time zone database. Nothing is fetched from a server, so it also works offline.' },
    { q: 'What counts as office hours?', a: '9:00 to 17:00, Monday to Friday, in that city’s local time. It is a rough guide: working hours and weekends differ around the world.' },
    { q: 'Is my list shared with anyone?', a: 'No. It is saved in this browser’s local storage and never leaves your device.' },
  ],
};
