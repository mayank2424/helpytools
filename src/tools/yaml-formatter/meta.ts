import type { ToolMeta } from '../../kit/types';

/** Preset of code-formatter: Code formatter set to YAML. */
export const meta: ToolMeta = {
  slug: 'yaml-formatter',
  added: '2026-12-04',
  name: 'YAML formatter',
  category: 'dev',
  base: 'code-formatter',
  preset: { lang: 'yaml' },
  summary: 'Tidy YAML with Prettier: consistent indentation and spacing for config files, CI workflows and Kubernetes manifests.',
  keywords: ['yaml formatter', 'format yaml', 'yaml beautifier', 'prettify yaml', 'yml formatter', 'yaml indent'],
  wave: 1,
  steps: [
    'Paste YAML code or open a .yaml file.',
    'YAML is already picked, so the formatted code appears as you type. Adjust indent and line width if you like.',
    'Copy the result or download it as a .yaml file.',
  ],
  faq: [
    { q: 'Does it keep my comments?', a: 'Yes. Prettier keeps comments and the order of keys. It changes indentation and spacing only.' },
    { q: 'Will it fix invalid YAML?', a: 'No. It has to parse the file first, so it stops at a syntax error and shows the line and column to fix.' },
    { q: 'Is my code uploaded?', a: 'No. Prettier runs in this tab and the page sends your code nowhere.' },
  ],
};
