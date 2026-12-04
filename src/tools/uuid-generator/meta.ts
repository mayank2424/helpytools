import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'uuid-generator',
  added: '2026-12-02',
  name: 'UUID generator',
  category: 'dev',
  summary: 'Generate UUID v4, time-ordered UUID v7 and ULID identifiers, one or a thousand at a time, and decode any UUID or ULID.',
  keywords: ['uuid', 'guid', 'uuid v4', 'uuid v7', 'ulid', 'random id', 'unique id', 'generate uuid', 'bulk uuid', 'guid generator', 'uuid decoder', 'rfc 9562'],
  wave: 1,
  steps: [
    'Pick UUID v4, UUID v7 or ULID and how many you need.',
    'Choose uppercase or no hyphens if your system wants them.',
    'Copy the list or download it as a text file. Paste any UUID below to see its version and time.',
  ],
  faq: [
    { q: 'Should I use v4 or v7?', a: 'Version 4 is fully random. Version 7 starts with a millisecond timestamp, so new IDs sort after older ones, which keeps database indexes compact. Both are defined in RFC 9562.' },
    { q: 'What is a ULID?', a: 'A 26 character ID made of a 48 bit millisecond timestamp and 80 random bits, written in Crockford base32. Like UUID v7 it sorts by creation time, and it avoids look-alike letters such as I, L, O and U.' },
    { q: 'Are these random enough?', a: 'Yes. The random bits come from your browser\'s cryptographic random generator (crypto.getRandomValues). Within one millisecond, v7 and ULID lists count up from a random start so they stay in order.' },
  ],
};
