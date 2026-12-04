import type { ToolMeta } from '../../kit/types';

/** Preset of Password generator: hexadecimal characters only. */
export const meta: ToolMeta = {
  slug: 'random-hex-string',
  added: '2026-12-04',
  name: 'Random hex string generator',
  category: 'dev',
  base: 'password-generator',
  preset: { hex: true, length: 32 },
  summary: 'Make random hexadecimal strings (0 to 9 and a to f) of any length from 4 to 128, for tokens, secrets and test IDs.',
  keywords: ['random hex string', 'hex generator', 'random hex', 'generate secret key', 'random token', 'hex key generator', 'random bytes hex'],
  wave: 1,
  steps: ['Hex characters and a length of 32 are already set.', 'Change the length and how many strings you need.', 'Copy a string, or download the list.'],
  faq: [
    { q: 'How many random bits are in a hex string?', a: 'Four per character. 32 hex characters carry 128 bits, the same as 16 random bytes; 64 characters carry 256 bits.' },
    { q: 'Is it random enough for secrets?', a: 'Each character comes from crypto.getRandomValues, the browser\'s cryptographically secure random source, with rejection sampling so all 16 characters are equally likely.' },
    { q: 'Can I get uppercase hex?', a: 'Not here; the output uses lowercase a to f. Hex is not case sensitive, so most systems accept either.' },
  ],
};
