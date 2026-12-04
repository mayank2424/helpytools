import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'cron-explainer',
  added: '2026-12-02',
  name: 'Cron expression explainer',
  category: 'dev',
  summary: 'Turn a cron expression into plain English and see its next five run times in your local time, field by field.',
  keywords: ['cron', 'crontab', 'cron expression', 'crontab guru', 'cron schedule', 'cron parser', 'cron to english', 'next run', 'cron syntax', 'every 5 minutes cron', 'schedule'],
  wave: 1,
  steps: [
    'Type a cron expression such as */15 9-17 * * MON-FRI, or pick a common one.',
    'Read what it means in plain English, with a breakdown of each field.',
    'Check the next five times it will run, shown in your own time zone.',
  ],
  faq: [
    { q: 'What happens when both day of month and day of week are set?', a: 'Standard cron runs the job when either one matches. So 0 0 13 * 5 runs on the 13th and on every Friday, not only on Friday the 13th. If either field starts with *, both have to match.' },
    { q: 'Does it support seconds?', a: 'Yes. Six fields are read with seconds first, as in Spring and node-cron. Five fields are classic crontab. Shortcuts like @daily and @hourly work too.' },
    { q: 'Which time zone are the run times in?', a: 'Your device\'s local time zone, shown under the list. A server usually runs cron in its own time zone, which is often UTC, so check that before relying on the times.' },
  ],
};
