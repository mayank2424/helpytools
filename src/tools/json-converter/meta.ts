import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'json-converter',
  added: '2026-12-02',
  name: 'JSON, YAML, TOML and XML converter',
  category: 'dev',
  summary: 'Convert between JSON, YAML, TOML and XML in any direction as you type, with clear line and column errors.',
  keywords: ['json to yaml', 'yaml to json', 'json to xml', 'xml to json', 'toml to json', 'json to toml', 'yaml to toml', 'convert json', 'config converter', 'yml'],
  accepts: ['application/json', '.json', 'application/yaml', '.yaml', '.yml', 'application/toml', '.toml', 'application/xml', '.xml', 'text/xml'],
  outputs: ['application/json', 'application/yaml', 'application/toml', 'application/xml'],
  wave: 1,
  steps: [
    'Paste JSON, YAML, TOML or XML, or open a file. The input format is detected for you.',
    'Pick the format you want. The result updates as you type.',
    'Copy the result or download it with the right file extension.',
  ],
  faq: [
    { q: 'What happens to null values in TOML?', a: 'TOML has no null, so keys whose value is null are left out. The page lists every key it left out so nothing disappears silently.' },
    { q: 'How are XML attributes handled?', a: 'Attributes become keys that start with @, and element text sits under #text when an element also has attributes. The same convention turns them back into attributes when you convert to XML.' },
    { q: 'Why does XML output start with a root element?', a: 'An XML document must have exactly one root element. When your data has several top level keys, they are wrapped in <root>.' },
  ],
};
