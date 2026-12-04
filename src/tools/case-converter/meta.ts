import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'case-converter',
  added: '2026-12-02',
  name: 'Case converter',
  category: 'text',
  summary: 'Change text to UPPER, lower, Title Case, Sentence case, camelCase, PascalCase, snake_case, kebab-case or CONSTANT_CASE as you type.',
  keywords: ['uppercase', 'lowercase', 'title case', 'sentence case', 'camel case', 'snake case', 'kebab case', 'capitalize', 'change case', 'pascal case', 'constant case'],
  accepts: ['.txt', '.md', 'text/plain', 'text/markdown'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt or .md file.',
    'Pick a case: UPPER, lower, Title, Sentence, or one of the code styles such as camelCase and snake_case.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'Which words stay lower case in Title Case?', a: 'Articles, conjunctions and prepositions of three letters or fewer (a, an, the, and, but, or, of, in, on, to, for, by and similar), following AP style. They are still capitalised when they start or end the title or follow a colon.' },
    { q: 'Does it keep names like iPhone and NASA?', a: 'Yes. In Title Case and Sentence case, words that already have a capital after the first letter are left as you typed them. If your whole text is in capitals, it is treated as shouting and converted normally.' },
    { q: 'How do the code styles handle each line?', a: 'Each line is converted on its own, so a list of names becomes a list of identifiers. Spaces, punctuation and existing camelCase humps all mark word breaks.' },
  ],
};
