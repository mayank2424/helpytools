import type { ToolMeta } from '../../kit/types';

/** Preset of code-formatter: Code formatter set to TypeScript. */
export const meta: ToolMeta = {
  slug: 'typescript-formatter',
  added: '2026-12-04',
  name: 'TypeScript formatter',
  category: 'dev',
  base: 'code-formatter',
  preset: { lang: 'typescript' },
  summary: 'Beautify TypeScript with Prettier, types, interfaces and generics included, with your indent and quote style.',
  keywords: ['typescript formatter', 'ts formatter', 'format typescript', 'prettify typescript', 'tsx formatter'],
  wave: 1,
  steps: [
    'Paste TypeScript code or open a .ts file.',
    'TypeScript is already picked, so the formatted code appears as you type. Adjust indent and line width if you like.',
    'Copy the result or download it as a .ts file.',
  ],
  faq: [
    { q: 'Does it check types?', a: 'No. It only parses the code to lay it out. Type errors are left for your compiler; only syntax errors stop formatting.' },
    { q: 'Does it read .tsx files?', a: 'Yes. Open a .tsx file and TypeScript is selected for you.' },
    { q: 'Is my code uploaded?', a: 'No. Prettier runs in this tab and the page sends your code nowhere.' },
  ],
};
