import type { ToolMeta } from '../../kit/types';

/** Preset of Password generator: digits only, 6 long. */
export const meta: ToolMeta = {
  slug: 'pin-generator',
  added: '2026-12-04',
  name: 'PIN generator',
  category: 'dev',
  base: 'password-generator',
  preset: { length: 6, lower: false, upper: false, digits: true, symbols: false },
  summary: 'Make random number PINs with your browser\'s secure random generator, one at a time or 20 at once.',
  keywords: ['pin generator', 'random pin', 'random number code', '4 digit pin', '6 digit pin', 'pin code generator', 'random digits'],
  wave: 1,
  steps: ['Digits only and 6 characters are already set. Change the length to 4 or more if you need to.', 'Pick how many PINs you want.', 'Copy a PIN, or download the list.'],
  faq: [
    { q: 'How random are these PINs?', a: 'Each digit comes from crypto.getRandomValues, the browser\'s secure random source, with rejection sampling so every digit from 0 to 9 is equally likely.' },
    { q: 'Why does it say the PIN is weak?', a: 'A 6 digit PIN has only a million possibilities (about 20 bits). That is fine where the device locks after a few wrong tries, but it is not a password.' },
    { q: 'Are the PINs saved anywhere?', a: 'No. They are made in this page and are gone when you close it.' },
  ],
};
