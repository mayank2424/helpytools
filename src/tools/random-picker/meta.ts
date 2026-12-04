import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'random-picker',
  added: '2026-12-02',
  name: 'Random picker',
  category: 'everyday',
  summary: 'Pick one or more random items from your own list, with a no repeats option and fair, cryptographically secure randomness.',
  keywords: ['random name picker', 'random picker', 'pick a name', 'random choice', 'raffle', 'draw names', 'shuffle list', 'random winner', 'giveaway picker'],
  wave: 1,
  steps: [
    'Type or paste your list, one item per line.',
    'Choose how many to pick and whether repeats are allowed.',
    'Press Pick. With no repeats, items already drawn stay out until you start over.',
  ],
  faq: [
    { q: 'Is the pick really random?', a: 'It uses your browser’s cryptographic random number generator (crypto.getRandomValues) and discards out of range values instead of using a plain remainder, so every item has exactly the same chance.' },
    { q: 'What does No repeats do?', a: 'Each item can only be drawn once until you press Start over, like pulling names from a hat. Turn it off to put every name back after each draw.' },
    { q: 'Is my list saved or sent anywhere?', a: 'The list stays in this browser tab and is remembered on this device only, so it is there next time. Nothing is uploaded.' },
  ],
};
