import type { ToolMeta } from '../../kit/types';

/** Preset of string-escape: String escape set to JSON, unescape. */
export const meta: ToolMeta = {
  slug: 'json-unescape',
  added: '2026-12-04',
  name: 'JSON unescape',
  category: 'dev',
  base: 'string-escape',
  preset: { lang: 'json', dir: 'unescape' },
  summary: 'Turn an escaped JSON string back into plain text: \\n becomes a line break, \\" a quote and \\u00e9 an é.',
  keywords: ['json unescape', 'unescape json string', 'json string decode', 'remove backslashes json', 'unescape quotes'],
  wave: 1,
  steps: [
    'Paste the escaped string, without its surrounding quotes.',
    'JSON and Unescape are already picked, so the plain text appears as you type.',
    'Copy the result or download it as a text file.',
  ],
  faq: [
    { q: 'Why does it say there is an unescaped quote?', a: 'Inside a JSON string a double quote must be written as \\". A bare quote usually means the surrounding quotes were pasted too, so remove them.' },
    { q: 'Which escapes does it understand?', a: 'All the ones JSON defines: \\", \\\\, \\/, \\b, \\f, \\n, \\r, \\t and \\u followed by four hex digits.' },
    { q: 'Is my text uploaded?', a: 'No. It is decoded in this tab. Nothing leaves your device.' },
  ],
};
