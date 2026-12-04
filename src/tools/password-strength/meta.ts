import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'password-strength',
  added: '2026-12-04',
  name: 'Password strength checker',
  category: 'security',
  summary: 'See how fast a password could be cracked, which patterns give it away (common passwords, keyboard walks, dates) and how to fix it.',
  keywords: ['password strength', 'password checker', 'how secure is my password', 'password meter', 'crack time', 'test password', 'is my password strong', 'zxcvbn', 'password entropy', 'common passwords'],
  wave: 2,
  steps: [
    'Type a password. It is checked on this page as you type and is never sent anywhere.',
    'Read the estimated guesses and the crack time for four kinds of attack.',
    'Look at the patterns found and the tips to make it stronger.',
  ],
  faq: [
    { q: 'Is my password sent anywhere?', a: 'No. The check runs in JavaScript on this page with lists bundled into it. Nothing is uploaded, logged or stored, and the page makes no network request when you type. You can switch off your connection and it still works.' },
    { q: 'How is the strength worked out?', a: 'Like zxcvbn (Dropbox\'s open source estimator), it looks for the patterns attackers try first: the 10,000 most common passwords (from SecLists, MIT licence), English words from the EFF word list, symbol swaps such as @ for a, reversed words, keyboard walks, sequences, repeats, years and dates. It then finds the cheapest way to cover the whole password with those patterns and brute force, and counts the guesses.' },
    { q: 'What do the crack times mean?', a: 'They divide the estimated guesses by four attack speeds: 100 guesses per hour (a rate limited login), 10 per second (no limit), 10,000 per second (a stolen database hashed with a slow hash such as bcrypt) and 10 billion per second (a fast hash such as MD5 on many graphics cards). Expected is half the guesses, the average; worst case is all of them. Real attacks vary a lot, so read these as ranges, not promises.' },
    { q: 'Why does a long password still score low?', a: 'Length only helps when it is unpredictable. A famous phrase, a repeated word or a keyboard row is guessed early no matter how long it is.' },
  ],
};
