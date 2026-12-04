import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'stopwatch',
  added: '2026-12-02',
  name: 'Stopwatch',
  category: 'everyday',
  summary: 'An online stopwatch with laps, split times, fastest and slowest lap, the Space key to start and stop, and a CSV export.',
  keywords: ['stopwatch', 'lap timer', 'split times', 'chronometer', 'stop watch', 'time laps', 'running timer'],
  outputs: ['text/csv'],
  wave: 1,
  steps: [
    'Press Start, or press Space anywhere on the page.',
    'Press Lap (or the L key) at each lap. The table shows lap and split times.',
    'Stop, then export the laps as a CSV file for a spreadsheet.',
  ],
  faq: [
    { q: 'What is the difference between lap time and split time?', a: 'Lap time is how long that one lap took. Split time is the total time on the stopwatch when you pressed Lap.' },
    { q: 'Is it accurate if I switch tabs?', a: 'Yes. It records when you pressed Start and reads the clock each time it updates, so a background tab that updates less often still shows the right time when you come back.' },
    { q: 'How precise is it?', a: 'It shows hundredths of a second and the CSV keeps whole milliseconds. Your reaction time when pressing the button matters far more than that.' },
  ],
};
