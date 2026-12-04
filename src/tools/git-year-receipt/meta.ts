import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'git-year-receipt',
  added: '2026-12-04',
  name: 'Git year receipt',
  category: 'receipts',
  summary: 'Paste or drop your git log and get a receipt of your coding year: commits, lines added and removed, streaks and your busiest day.',
  keywords: ['git wrapped', 'year in code', 'commits this year', 'git stats', 'git log', 'coding year', 'github wrapped', 'contribution stats', 'developer year in review'],
  accepts: ['.txt', '.log', 'text/plain'],
  wave: 1,
  steps: ['Run the command shown in each repository you want to count (it saves your own commits for the year to a text file).', 'Drop the files here, or paste the output.', 'Read your year, then press Print receipt to save or share it.'],
  faq: [
    { q: 'Does it read my code or commit messages?', a: 'It reads the log text in this tab only. The receipt shows numbers, not messages, and nothing is uploaded. The page shows your biggest commit message so you can check the log was right.' },
    { q: 'Can I count several repositories?', a: 'Yes. Run the command in each one and drop all the files at once, or paste one log after another.' },
    { q: 'Why are merge commits counted separately?', a: 'A merge usually brings in lines someone already wrote, so its lines are left out of the added and removed totals. Merges still count as commits and active days.' },
    { q: 'Which time zone is used?', a: 'The time each commit was made where its author was, as git records it. A commit at 23:30 in Mumbai counts as late evening even if you read the log somewhere else.' },
  ],
};
