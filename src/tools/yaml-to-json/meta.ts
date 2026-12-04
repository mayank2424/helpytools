import type { ToolMeta } from '../../kit/types';

/** Preset of json-converter: JSON converter set to YAML in, JSON out. */
export const meta: ToolMeta = {
  slug: 'yaml-to-json',
  added: '2026-12-04',
  name: 'YAML to JSON',
  category: 'dev',
  base: 'json-converter',
  preset: { from: 'yaml', to: 'json' },
  summary: 'Convert YAML config files, workflows or manifests to JSON as you type, with clear errors for invalid YAML.',
  keywords: ['yaml to json', 'yml to json', 'convert yaml to json', 'yaml json converter', 'yaml parser online'],
  wave: 1,
  steps: [
    'Paste YAML or open a .yaml or .yml file.',
    'YAML in and JSON out are already picked, so the JSON appears as you type.',
    'Copy the JSON or download it as a .json file.',
  ],
  faq: [
    { q: 'What happens to comments and anchors?', a: 'JSON has no comments, so they are dropped. Anchors and aliases are resolved, so each alias becomes a full copy of the value it points to.' },
    { q: 'How are dates converted?', a: 'A YAML date such as 2026-12-04 becomes a JSON string in ISO format, since JSON has no date type.' },
    { q: 'Can it read a file with several documents?', a: 'No. It reads one YAML document. Split a file with several --- separated documents and convert them one at a time.' },
    { q: 'Is my data uploaded?', a: 'No. It is converted in this tab. Nothing leaves your device.' },
  ],
};
