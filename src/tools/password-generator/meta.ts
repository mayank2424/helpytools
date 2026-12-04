import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'password-generator',
  added: '2026-12-02',
  name: 'Password generator',
  category: 'dev',
  summary: 'Make strong random passwords or memorable passphrases with your browser\'s cryptographic random generator, and see their strength in bits.',
  keywords: ['password', 'password generator', 'random password', 'strong password', 'passphrase', 'diceware', 'secure password', 'generate password', 'password strength', 'entropy', 'memorable password'],
  wave: 1,
  steps: [
    'Choose a random password or a passphrase of words.',
    'Set the length and the kinds of characters, or the number of words and the separator.',
    'Copy the result. The strength shows how many bits of randomness it has.',
  ],
  faq: [
    { q: 'How random is it?', a: 'Every character or word is picked with crypto.getRandomValues, the browser\'s cryptographic random source, using rejection sampling so no character is more likely than another. Nothing is generated or stored on a server.' },
    { q: 'What do the bits mean?', a: 'Bits measure how many guesses an attacker who knows your settings would need: each extra bit doubles it. A random password scores length times log2 of the number of possible characters. A passphrase scores the number of words times log2(7776), about 12.9 bits per word.' },
    { q: 'Where do the passphrase words come from?', a: 'From a list of 7776 short words built from Webster\'s Second New International Dictionary (1934), whose copyright has lapsed. The list is bundled with the page, so passphrases work offline.' },
    { q: 'Is a passphrase as strong as a password?', a: 'It can be. Six random words give about 77 bits, similar to a 13 character password using letters, digits and symbols, and they are much easier to type and remember.' },
  ],
};
