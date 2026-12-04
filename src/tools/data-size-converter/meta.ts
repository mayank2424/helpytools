import type { ToolMeta } from '../../kit/types';

/** Preset of Unit converter: opens on data size. */
export const meta: ToolMeta = {
  slug: 'data-size-converter',
  added: '2026-12-04',
  name: 'Data size converter',
  category: 'everyday',
  base: 'unit-converter',
  preset: { cat: 'data' },
  summary: 'Convert bytes, KB, MB, GB and TB, binary KiB, MiB and GiB, and bits, so drive and download sizes add up.',
  keywords: ['data size converter', 'gb to mb', 'mb to gb', 'gb to gib', 'bytes to mb', 'mbps to mb', 'file size converter', 'kib to kb'],
  wave: 1,
  steps: ['Type a size.', 'Pick the units, such as GB to GiB or megabits to megabytes.', 'Read the result, or see the size in every unit in the table.'],
  faq: [
    { q: 'Is a gigabyte 1,000 or 1,024 megabytes?', a: 'Both conventions exist. GB, MB and kB are powers of 1000. GiB, MiB and KiB are powers of 1024. They are listed separately and labelled, so you can see the difference.' },
    { q: 'Why does my 500 GB drive show less space?', a: 'The maker counts 500,000,000,000 bytes, while some systems count in GiB. That is about 465.66 GiB: the same bytes, a different unit.' },
    { q: 'How do I turn Mbps into MB per second?', a: 'Pick megabits as the from unit and megabytes as the to unit. There are 8 bits in a byte, so 100 megabits is 12.5 megabytes.' },
  ],
};
