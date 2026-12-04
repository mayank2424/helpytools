import type { ToolMeta } from '../../kit/types';

/** Preset of Plist viewer: opens on the JSON view. */
export const meta: ToolMeta = {
  slug: 'plist-to-json',
  added: '2026-12-04',
  name: 'Plist to JSON',
  category: 'mac',
  base: 'plist-viewer',
  preset: { view: 'json' },
  summary: 'Convert binary or XML property list files from macOS and iOS into readable JSON, with dates and data kept.',
  keywords: ['plist to json', 'convert plist', 'binary plist to json', 'info.plist to json', 'plist converter', 'bplist to json'],
  wave: 1,
  steps: ['Drop a .plist file (binary or XML), or paste XML.', 'The JSON view is already selected.', 'Copy the JSON or press Download .json.'],
  faq: [
    { q: 'Does it read binary plists?', a: 'Yes. Both the binary format (bplist00) and XML property lists are read in the browser, with no need for plutil.' },
    { q: 'What happens to dates and data blobs?', a: 'JSON has no date or binary type, so dates become {"$date": "..."} objects with an ISO time and data becomes {"$data": "..."} in base64. The same page can turn that JSON back into a plist.' },
    { q: 'Is my file uploaded?', a: 'No. It is parsed in this tab and never leaves your device.' },
  ],
};
