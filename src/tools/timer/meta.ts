import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'timer',
  added: '2026-12-02',
  name: 'Timer',
  category: 'everyday',
  summary: 'A countdown timer with presets that chimes at zero, shows the time left in the tab title and stays accurate in background tabs.',
  keywords: ['countdown', 'timer', 'online timer', 'kitchen timer', 'alarm', 'egg timer', 'minute timer', '5 minute timer', '10 minute timer'],
  wave: 1,
  steps: [
    'Pick a preset or type hours, minutes and seconds.',
    'Press Start. The time left also shows in the tab title, so you can switch tabs.',
    'At zero you hear a chime and see Time is up. Press Reset to run it again.',
  ],
  faq: [
    { q: 'Does it keep time if I switch tabs?', a: 'Yes. The timer stores the moment it will end and works out the time left from the clock each time it updates, so a tab the browser slows down in the background still ends on time.' },
    { q: 'Why did I not hear the chime?', a: 'Check that Sound at zero is ticked and your device is not muted. Browsers only allow sound after you press a button on the page, so the chime is set up when you press Start.' },
    { q: 'What is the longest timer?', a: 'Up to 100 hours. For anything longer, a calendar reminder is a better fit.' },
  ],
};
