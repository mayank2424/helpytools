import type { ToolMeta } from '../../kit/types';

/** Preset of case-converter: Case converter set to CONSTANT_CASE. */
export const meta: ToolMeta = {
  slug: 'constant-case',
  added: '2026-12-04',
  name: 'CONSTANT_CASE converter',
  category: 'text',
  base: 'case-converter',
  preset: { case: 'constant' },
  summary: 'Turn phrases or camelCase names into CONSTANT_CASE, also called SCREAMING_SNAKE_CASE, for constants and environment variables.',
  keywords: ['constant case', 'screaming snake case', 'upper snake case', 'convert to constant case', 'environment variable name'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt or .md file.',
    'CONSTANT_CASE is already picked, so the converted text appears as you type.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'Where is CONSTANT_CASE used?', a: 'Mostly for constants in code and for environment variable names, such as MAX_RETRIES or DATABASE_URL.' },
    { q: 'How does it split camelCase?', a: 'Capital humps mark word breaks, so maxRetryCount becomes MAX_RETRY_COUNT. Spaces, hyphens and other punctuation split words too.' },
    { q: 'Can I convert a whole list at once?', a: 'Yes. Each line is converted on its own and empty lines are kept.' },
  ],
};
