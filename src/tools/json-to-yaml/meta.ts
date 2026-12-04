import type { ToolMeta } from '../../kit/types';

/** Preset of json-converter: JSON converter set to JSON in, YAML out. */
export const meta: ToolMeta = {
  slug: 'json-to-yaml',
  added: '2026-12-04',
  name: 'JSON to YAML',
  category: 'dev',
  base: 'json-converter',
  preset: { from: 'json', to: 'yaml' },
  summary: 'Convert JSON to clean, readable YAML as you type, with 2 or 4 space indents and long strings kept on one line.',
  keywords: ['json to yaml', 'convert json to yaml', 'json yaml converter', 'json to yml'],
  wave: 1,
  steps: [
    'Paste JSON or open a .json file.',
    'JSON in and YAML out are already picked, so the YAML appears as you type.',
    'Copy the YAML or download it as a .yaml file.',
  ],
  faq: [
    { q: 'Is the key order kept?', a: 'Yes. Keys come out in the same order as in your JSON.' },
    { q: 'Are long strings folded?', a: 'No. Long strings stay on one line so the output matches your data exactly. Strings that YAML would misread, such as "yes" or "1.0", are quoted.' },
    { q: 'Is my data uploaded?', a: 'No. It is converted in this tab. Nothing leaves your device.' },
  ],
};
