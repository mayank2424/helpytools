import type { ToolMeta } from '../../kit/types';

/** Preset of case-converter: Case converter set to kebab-case. */
export const meta: ToolMeta = {
  slug: 'kebab-case',
  added: '2026-12-04',
  name: 'kebab-case converter',
  category: 'text',
  base: 'case-converter',
  preset: { case: 'kebab' },
  summary: 'Turn titles, camelCase or snake_case into kebab-case: lower case words joined by hyphens, handy for CSS classes and file names.',
  keywords: ['kebab case', 'kebab-case converter', 'convert to kebab case', 'dash case', 'hyphen case', 'camel case to kebab case'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt or .md file.',
    'kebab-case is already picked, so the converted text appears as you type.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'What happens to punctuation?', a: 'Any character that is not a letter or digit splits words and is dropped, so "Hello, World!" becomes hello-world.' },
    { q: 'Is kebab-case the same as a URL slug?', a: 'Close, but kebab-case keeps accented letters such as é as they are. For web addresses, the Slug generator is made for that job.' },
    { q: 'Can I convert a whole list at once?', a: 'Yes. Each line is converted on its own and empty lines are kept.' },
  ],
};
