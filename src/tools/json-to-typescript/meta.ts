import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'json-to-typescript',
  added: '2026-12-02',
  name: 'JSON to TypeScript',
  category: 'dev',
  summary: 'Turn a JSON sample into TypeScript interfaces or types, with nested types, unions and optional keys worked out for you.',
  keywords: ['json to ts', 'json to typescript', 'typescript interface', 'generate types', 'json to interface', 'quicktype', 'ts types from json', 'api response types'],
  accepts: ['application/json', '.json'],
  outputs: ['text/plain'],
  wave: 1,
  steps: [
    'Paste a JSON sample, such as an API response, or open a .json file.',
    'Name the root type and choose interface or type, readonly and export.',
    'Copy the TypeScript or download it as a .ts file.',
  ],
  faq: [
    { q: 'How are optional keys decided?', a: 'When an array holds several objects, a key that is missing from some of them is marked optional with a question mark. Turn this off to make every key required.' },
    { q: 'What does it do with mixed values?', a: 'Values of different types under the same key become a union such as string | null. Empty arrays become unknown[] because the sample does not say what they hold.' },
    { q: 'Does it guess dates or enums?', a: 'No. It types what JSON can express: strings, numbers, booleans, null, arrays and objects. A date string stays a string.' },
  ],
};
