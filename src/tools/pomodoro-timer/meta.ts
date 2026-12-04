import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'pomodoro-timer',
  added: '2026-12-02',
  name: 'Pomodoro timer',
  category: 'everyday',
  summary: 'A Pomodoro focus timer with your own focus and break lengths, a long break every few sessions, a chime and optional notifications.',
  keywords: ['pomodoro', 'focus timer', 'tomato timer', 'study timer', 'work timer', 'break timer', 'productivity', '25 minute timer'],
  wave: 1,
  steps: [
    'Set focus and break lengths, or keep 25 minutes of focus and 5 minute breaks.',
    'Press Start. The tab title shows the time left and a chime marks each change.',
    'Press Notify me if you also want a system notification when a phase ends.',
  ],
  faq: [
    { q: 'What is the Pomodoro technique?', a: 'A way of working in short, timed blocks: a focus session (traditionally 25 minutes), then a short break, with a longer break after every four sessions. You can change all of these numbers here.' },
    { q: 'Why does it ask before sending notifications?', a: 'The page only asks your browser for notification permission when you press Notify me. Without it, the chime and the tab title still tell you when a phase ends.' },
    { q: 'Does it keep going in a background tab?', a: 'Yes. It works from the time each phase ends, not from counting seconds, so even if the browser slows a background tab it switches phases at the right moment.' },
  ],
  browsers: { needs: 'Notification', note: 'Notifications are optional. Some browsers, including Safari on iPhone outside a home screen app, do not offer them; the chime and tab title still work.' },
};
