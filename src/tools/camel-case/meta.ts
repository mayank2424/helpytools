import type { ToolMeta } from '../../kit/types';

/** Preset of case-converter: Case converter set to camelCase. */
export const meta: ToolMeta = {
  slug: 'camel-case',
  added: '2026-12-04',
  name: 'camelCase converter',
  category: 'text',
  base: 'case-converter',
  preset: { case: 'camel' },
  summary: 'Turn phrases, column names or snake_case into camelCase identifiers, one per line, as you type.',
  keywords: ['camel case', 'camelcase converter', 'convert to camel case', 'snake case to camel case', 'text to camelcase'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt or .md file.',
    'camelCase is already picked, so the converted text appears as you type.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'How does it find the words?', a: 'Spaces, punctuation, underscores, hyphens and existing capital humps all split words, so "user_account id", "user-account-id" and "UserAccountId" all become userAccountId.' },
    { q: 'What happens to acronyms like ID or HTML?', a: 'Each one is treated as a single word and lowered after its first letter, so "user ID" becomes userId and "parse HTML file" becomes parseHtmlFile.' },
    { q: 'Can I convert a whole list at once?', a: 'Yes. Each line is converted on its own, so a list of names becomes a list of camelCase identifiers. Empty lines are kept.' },
  ],
};
