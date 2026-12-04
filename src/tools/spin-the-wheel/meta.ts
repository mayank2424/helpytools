import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'spin-the-wheel',
  added: '2026-12-02',
  name: 'Spin the wheel',
  category: 'everyday',
  summary: 'Spin a wheel of your own entries to pick a name, a prize or what to eat, with fair cryptographic randomness and a calm animation.',
  keywords: ['wheel of names', 'spinner', 'decision wheel', 'random wheel', 'prize wheel', 'name wheel', 'wheel spinner', 'what to eat', 'yes or no wheel'],
  wave: 1,
  steps: [
    'Type your entries, one per line. The wheel updates as you type.',
    'Press Spin. The winner is chosen fairly first, then the wheel turns to it.',
    'Read the result below the wheel, and remove it if you want to spin again without it.',
  ],
  faq: [
    { q: 'Is the wheel fair?', a: 'Yes. The winner is drawn with your browser’s cryptographic random number generator, giving every entry the same chance, and the animation then stops on that entry. Where it lands inside the slice is random too.' },
    { q: 'Can I turn off the spinning animation?', a: 'If your device is set to reduce motion, the wheel skips the spin and shows the result straight away.' },
    { q: 'How many entries can it hold?', a: 'From 2 to 100. Long names are shortened on the wheel itself, but the result always shows the full text.' },
  ],
};
