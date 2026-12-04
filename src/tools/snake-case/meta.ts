import type { ToolMeta } from '../../kit/types';

/** Preset of case-converter: Case converter set to snake_case. */
export const meta: ToolMeta = {
  slug: 'snake-case',
  added: '2026-12-04',
  name: 'snake_case converter',
  category: 'text',
  base: 'case-converter',
  preset: { case: 'snake' },
  summary: 'Turn phrases, camelCase or kebab-case names into snake_case: lower case words joined by underscores, one per line.',
  keywords: ['snake case', 'snake_case converter', 'camel case to snake case', 'convert to snake case', 'underscore case'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt or .md file.',
    'snake_case is already picked, so the converted text appears as you type.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'Can it turn camelCase into snake_case?', a: 'Yes. Capital humps mark word breaks, so userAccountId becomes user_account_id, and a capital after a digit starts a new word too, so base64Encode becomes base64_encode.' },
    { q: 'What happens to punctuation and accents?', a: 'Anything that is not a letter or digit splits words and is dropped. Accented letters such as é are kept as they are.' },
    { q: 'What if I need capitals, like USER_ID?', a: 'That style is CONSTANT_CASE. Pick it on the same tool, or open the CONSTANT_CASE converter.' },
  ],
};
