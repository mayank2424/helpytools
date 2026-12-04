import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'timestamp-converter',
  added: '2026-12-02',
  name: 'Unix timestamp converter',
  category: 'dev',
  summary: 'Convert Unix timestamps in seconds, milliseconds, micro or nanoseconds to local, UTC and ISO dates, and dates back to timestamps.',
  keywords: ['unix timestamp', 'epoch converter', 'epoch to date', 'timestamp to date', 'date to timestamp', 'unix time', 'milliseconds to date', 'iso 8601', 'utc time', 'posix time'],
  wave: 1,
  steps: [
    'Paste a Unix timestamp. Seconds, milliseconds, microseconds and nanoseconds are told apart by length.',
    'Read the date in your time zone, in UTC, as ISO 8601 and as a relative time.',
    'Or type a date below to get its Unix timestamp in seconds and milliseconds.',
  ],
  faq: [
    { q: 'How does it know seconds from milliseconds?', a: 'By the number of digits: up to 11 digits is read as seconds, 12 to 14 as milliseconds, 15 to 17 as microseconds and 18 or more as nanoseconds. You can also pick the unit yourself.' },
    { q: 'Which time zone is used?', a: 'Your device time zone for the local time, plus UTC. A date you type without a zone is read in your time zone unless you switch it to UTC.' },
    { q: 'Do leap seconds count?', a: 'No. Unix time ignores leap seconds, so every day is exactly 86,400 seconds, and this tool follows that rule.' },
  ],
};
