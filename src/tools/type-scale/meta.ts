import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'type-scale',
  added: '2026-12-04',
  name: 'Type scale generator',
  category: 'dev',
  summary: 'Pick a base size and a ratio to get a matching set of font sizes, see them on real text, and copy them as CSS variables in rem.',
  keywords: ['type scale', 'typographic scale', 'modular scale', 'font size scale', 'font sizes', 'typography', 'design tokens', 'rem calculator', 'heading sizes', 'golden ratio type'],
  wave: 1,
  steps: [
    'Set your base font size, usually 16 px.',
    'Pick a ratio. Smaller ratios suit apps and dense pages, larger ones suit headlines.',
    'Check the preview, then copy the CSS variables.',
  ],
  faq: [
    { q: 'What is a type scale?', a: 'A set of font sizes where each one is the size below it multiplied by the same ratio. Sizes made this way look related, so headings and body text sit well together.' },
    { q: 'Which ratio should I use?', a: 'There is no single right answer. 1.2 or 1.25 gives gentle steps that work for interfaces. 1.333 and above gives bigger jumps that suit marketing pages and posters. Try a few on your own text.' },
    { q: 'How are rem values worked out?', a: 'Each size in pixels is divided by the root size, which is 16 px in browsers unless a site changes it. So 20 px is 1.25 rem.' },
  ],
};
