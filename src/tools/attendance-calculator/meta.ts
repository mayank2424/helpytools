import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'attendance-calculator',
  added: '2026-12-04',
  name: 'Attendance calculator',
  category: 'everyday',
  summary: 'See your attendance percentage, how many classes you can miss and still stay above your target, or how many you must attend in a row to get back to it.',
  keywords: ['attendance', 'attendance percentage', '75 percent attendance', 'bunk calculator', 'how many classes can i miss', 'classes to attend', 'college attendance', 'lectures', 'school'],
  wave: 1,
  steps: [
    'Type how many classes you attended and how many were held.',
    'Set the attendance you need, for example 75%.',
    'Read how many classes you can miss, or must attend in a row, to stay at or above it.',
  ],
  faq: [
    { q: 'How is the number of classes I can miss worked out?', a: 'It is the largest number of extra classes you can skip so that classes attended divided by classes held stays at or above your target. With 36 of 40 and a 75% target, you can miss 8: 36 of 48 is exactly 75%.' },
    { q: 'How many classes do I need to attend to get back to 75%?', a: 'If you are below the target, it shows how many classes you must attend in a row, with no misses. With 20 of 40 and a 75% target, that is 40 classes: 60 of 80 is 75%.' },
    { q: 'Does it count labs or weighted classes?', a: 'No. Every class counts once. If your college weighs labs or tutorials differently, work each out separately or follow your college rules.' },
  ],
};
