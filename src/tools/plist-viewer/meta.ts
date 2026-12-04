import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'plist-viewer',
  added: '2026-12-02',
  name: 'Plist viewer and converter',
  category: 'mac',
  summary: 'Open binary or XML property lists as a readable tree and JSON, and turn JSON back into an XML plist, with dates and data kept.',
  keywords: ['plist', 'property list', 'bplist', 'binary plist', 'info.plist', 'plist to json', 'json to plist', 'plutil', 'xml', 'mac', 'preferences'],
  accepts: ['.plist', 'application/x-plist', '.json', 'application/json', '.xml', 'application/xml'],
  outputs: ['application/x-plist', 'application/json'],
  wave: 1,
  steps: [
    'Drop a .plist file (binary or XML) or JSON, or paste text.',
    'Browse the tree, or switch to JSON or XML plist.',
    'Copy or download the converted file.',
  ],
  faq: [
    { q: 'How are dates and data shown in JSON?', a: 'JSON has no date or binary type, so dates become {"$date": "2026-11-30T09:15:00Z"} and data becomes {"$data": "base64"}. Converting that JSON back gives real <date> and <data> values again.' },
    { q: 'Why did a number change type when I converted JSON?', a: 'JSON does not separate whole numbers from decimals, so whole numbers become <integer> and the rest <real>.' },
    { q: 'Does it read old-style plists?', a: 'Not the old OpenStep text format with braces and semicolons. Convert those first with plutil -convert xml1 file.plist, which ships with macOS.' },
  ],
};
