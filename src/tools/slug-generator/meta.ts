import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'slug-generator',
  added: '2026-12-02',
  name: 'Slug generator',
  category: 'text',
  summary: 'Turn titles into clean URL slugs, one per line, with accents transliterated, your choice of separator and an optional maximum length.',
  keywords: ['url slug', 'slugify', 'permalink', 'seo url', 'url friendly', 'transliterate', 'kebab case url', 'clean url'],
  accepts: ['.txt', 'text/plain'],
  wave: 1,
  steps: [
    'Type or paste titles, one per line.',
    'Pick the separator, maximum length and whether to drop small words such as "the" and "of".',
    'Copy the slugs. Accented letters, Cyrillic and Greek are turned into plain Latin letters.',
  ],
  faq: [
    { q: 'How are accents and other alphabets handled?', a: 'Accents are removed (é becomes e), letters such as ß, æ and ø get their usual spellings (ss, ae, o), and Cyrillic and Greek are transliterated letter by letter. Turn transliteration off to keep Unicode letters in the slug.' },
    { q: 'Does the maximum length cut words in half?', a: 'No. The slug is cut at the last separator before the limit, so it ends on a whole word whenever possible.' },
  ],
};
