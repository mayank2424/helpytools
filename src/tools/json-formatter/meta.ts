import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'json-formatter',
  added: '2026-12-02',
  name: 'JSON formatter and validator',
  category: 'dev',
  summary: 'Format, validate and minify JSON, see the exact line and column of any error, and explore it as a collapsible tree.',
  keywords: ['json', 'beautify', 'pretty print', 'validate', 'validator', 'lint', 'minify', 'json viewer', 'tree view', 'json checker', 'format json', 'parse error'],
  accepts: ['application/json', '.json', '.geojson', 'text/plain', '.txt'],
  outputs: ['application/json'],
  wave: 1,
  steps: [
    'Paste JSON, open a .json file, or press Try an example.',
    'Pick the indent and whether to sort keys. Errors show the line and column as you type.',
    'Copy or download the formatted or minified result, or browse it in the tree view.',
  ],
  faq: [
    { q: 'Will it change my numbers?', a: 'No. Numbers and strings are kept exactly as you wrote them, so large IDs like 12345678901234567890 are not rounded the way JSON.parse would round them.' },
    { q: 'Does it accept comments or trailing commas?', a: 'No. It checks strict JSON as defined in RFC 8259, and tells you where a comment, trailing comma or single quote breaks it so you can fix it.' },
    { q: 'Is my JSON sent anywhere?', a: 'No. Parsing and formatting happen in your browser. Large files are processed in a background worker so the page stays responsive.' },
  ],
};
