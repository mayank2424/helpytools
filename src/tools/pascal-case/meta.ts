import type { ToolMeta } from '../../kit/types';

/** Preset of case-converter: Case converter set to PascalCase. */
export const meta: ToolMeta = {
  slug: 'pascal-case',
  added: '2026-12-04',
  name: 'PascalCase converter',
  category: 'text',
  base: 'case-converter',
  preset: { case: 'pascal' },
  summary: 'Turn phrases or snake_case names into PascalCase, also called UpperCamelCase, for class and component names.',
  keywords: ['pascal case', 'pascalcase converter', 'upper camel case', 'convert to pascal case', 'class name case'],
  wave: 1,
  steps: [
    'Paste or type your text, or open a .txt or .md file.',
    'PascalCase is already picked, so the converted text appears as you type.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'How is PascalCase different from camelCase?', a: 'PascalCase capitalises every word, the first one too (UserAccount). camelCase keeps the first word lower case (userAccount).' },
    { q: 'What happens to digits?', a: 'They stay where they are and join the word next to them, so "version 2 api" becomes Version2Api.' },
    { q: 'Can I convert a whole list at once?', a: 'Yes. Each line becomes its own name, and empty lines are kept, so a column of labels turns into a column of PascalCase names.' },
  ],
};
