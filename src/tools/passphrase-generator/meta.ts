import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'passphrase-generator',
  added: '2026-12-04',
  name: 'Passphrase generator',
  category: 'security',
  summary: 'Make diceware passphrases from the EFF large word list with your browser\'s secure random generator, and see their entropy in bits.',
  keywords: ['passphrase generator', 'diceware', 'eff wordlist', 'random words', 'memorable password', 'correct horse battery staple', 'password from words', 'xkcd password', 'master password', 'entropy'],
  wave: 2,
  steps: [
    'Choose how many words, the separator, capitals and whether to add a digit.',
    'A new passphrase appears at once, with its entropy in bits.',
    'Copy it, or press Generate new until you get one you like.',
  ],
  faq: [
    { q: 'Where do the words come from?', a: 'From the EFF Large Wordlist for passphrases by the Electronic Frontier Foundation (eff.org/dice), used under the Creative Commons Attribution 3.0 US licence. It has 7776 words, one for every roll of five dice, chosen to be easy to type and remember.' },
    { q: 'How random is it?', a: 'Each word is picked with crypto.getRandomValues, the browser\'s cryptographic random source, using rejection sampling so every word is exactly equally likely. Nothing is sent or stored.' },
    { q: 'How many bits does it have?', a: 'Each word adds log2(7776), about 12.9 bits. Six words give about 77.5 bits. A digit in a random word adds log2(10) plus log2 of the number of words. Capitals and separators add nothing, because an attacker can assume your settings.' },
    { q: 'How many words should I use?', a: 'For a password manager or disk encryption master passphrase, six or more. Five words (about 64.6 bits) is reasonable for accounts that limit login attempts.' },
  ],
};
