import type { ToolMeta } from '../../kit/types';

/** Preset of json-converter: JSON converter set to XML in, JSON out. */
export const meta: ToolMeta = {
  slug: 'xml-to-json',
  added: '2026-12-04',
  name: 'XML to JSON',
  category: 'dev',
  base: 'json-converter',
  preset: { from: 'xml', to: 'json' },
  summary: 'Convert XML to JSON as you type: attributes become @ keys and repeated elements become arrays.',
  keywords: ['xml to json', 'convert xml to json', 'xml json converter', 'parse xml to json'],
  wave: 1,
  steps: [
    'Paste XML or open a .xml file.',
    'XML in and JSON out are already picked, so the JSON appears as you type.',
    'Copy the JSON or download it as a .json file.',
  ],
  faq: [
    { q: 'How are attributes and text handled?', a: 'Attributes become keys that start with @. When an element has attributes and text, the text sits under #text.' },
    { q: 'When do I get an array?', a: 'An element that repeats under the same parent becomes an array. One that appears once becomes a single value, so the shape can change if the count changes.' },
    { q: 'Are numbers converted?', a: 'Text that looks like a number becomes a JSON number, except values with leading zeros such as 007, which stay strings.' },
    { q: 'Is my data uploaded?', a: 'No. It is converted in this tab. Nothing leaves your device.' },
  ],
};
