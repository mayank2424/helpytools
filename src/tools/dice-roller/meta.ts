import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'dice-roller',
  added: '2026-12-02',
  name: 'Dice roller',
  category: 'everyday',
  summary: 'Roll virtual dice with notation like 2d6+1 or d20, flip a coin, and keep a history, using fair cryptographic randomness.',
  keywords: ['dice', 'roll dice', 'd20', 'dnd dice', 'virtual dice', 'coin flip', 'flip a coin', 'heads or tails', 'rpg dice', '2d6'],
  wave: 1,
  steps: [
    'Type dice notation such as 2d6+1, or tap a die like d20.',
    'Press Roll (or Enter) to see each die and the total.',
    'Flip a coin when you only need heads or tails. Recent rolls are listed below.',
  ],
  faq: [
    { q: 'How do I write dice notation?', a: 'NdS means N dice with S sides, so 3d6 rolls three six sided dice. Add or subtract numbers or other groups: 2d6+1d4-1. d% is a 100 sided die and dF is a Fudge die showing minus, blank or plus.' },
    { q: 'Are the rolls fair?', a: 'Each die uses your browser’s cryptographic random number generator with rejection sampling, so every face is equally likely. There is no streak or memory between rolls.' },
    { q: 'How many dice can I roll?', a: 'Up to 100 dice in one group and 500 in a single roll, each with up to 1000 sides.' },
  ],
};
