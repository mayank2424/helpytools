import type { ToolMeta } from '../../kit/types';

/** Preset of json-formatter: JSON formatter with keys sorted. */
export const meta: ToolMeta = {
  slug: 'json-sort-keys',
  added: '2026-12-04',
  name: 'Sort JSON keys',
  category: 'dev',
  base: 'json-formatter',
  preset: { sortKeys: true },
  summary: 'Sort the keys of every JSON object from A to Z, at every level, and get it back formatted or minified.',
  keywords: ['sort json keys', 'json sort keys', 'alphabetize json', 'order json keys', 'sort json alphabetically'],
  wave: 1,
  steps: [
    'Paste JSON or open a .json file.',
    'Sort keys A to Z is already ticked, so every object comes out with its keys in order.',
    'Copy the result or download it, formatted or minified.',
  ],
  faq: [
    { q: 'Are nested objects sorted too?', a: 'Yes. Keys are sorted in every object at every level. Arrays keep their order, since the order of a list is part of its meaning.' },
    { q: 'Why sort keys at all?', a: 'Sorted keys make two JSON files easy to compare and keep diffs small when files are kept in version control.' },
    { q: 'Is my JSON uploaded?', a: 'No. It is sorted in this tab. Nothing leaves your device.' },
  ],
};
