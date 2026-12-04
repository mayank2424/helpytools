import type { ToolMeta } from '../../kit/types';

/** Preset of case-converter: Case converter set to Title Case. */
export const meta: ToolMeta = {
  slug: 'title-case',
  added: '2026-12-04',
  name: 'Title case converter',
  category: 'text',
  base: 'case-converter',
  preset: { case: 'title' },
  summary: 'Capitalise headlines and titles with the small-word rules of AP style, keeping names like iPhone and NASA as typed.',
  keywords: ['title case', 'title case converter', 'capitalize title', 'headline capitalization', 'capitalize each word'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt or .md file.',
    'Title Case is already picked, so the converted text appears as you type.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'Which words stay lower case?', a: 'Short articles, conjunctions and prepositions (a, an, the, and, but, or, of, in, on, to, for, by and similar), following AP style. They are still capitalised when they start or end the title or come right after a colon.' },
    { q: 'Are words like iPhone and NASA kept?', a: 'Yes. A word that already has a capital after its first letter is left as typed. If a line is mostly capitals it is treated as shouting and converted normally.' },
    { q: 'Can I convert several titles at once?', a: 'Yes. Each line is treated as its own title.' },
  ],
};
