import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'url-encoder',
  added: '2026-12-02',
  name: 'URL encoder, decoder and parser',
  category: 'dev',
  summary: 'Percent-encode or decode text for URLs, and split any URL into its parts with the query parameters laid out as a table.',
  keywords: ['url encode', 'url decode', 'percent encoding', 'urlencode', 'encodeURIComponent', 'query string', 'url parser', 'query parameters', 'decode url', '%20'],
  wave: 1,
  steps: [
    'Pick Encode, Decode or Parse URL.',
    'Paste your text or URL. The result updates as you type.',
    'Copy the result, or read the URL parts and query parameters in the table.',
  ],
  faq: [
    { q: 'Component or whole URL: which should I pick?', a: 'Use Component for a single value going into a query string or path segment: it encodes & = ? / and more. Use Whole URL to clean up spaces and accents in a full link while keeping its structure.' },
    { q: 'Should spaces be + or %20?', a: 'HTML forms send spaces as + in query strings (application/x-www-form-urlencoded). Everywhere else %20 is the safe choice. Turn on Spaces as + only for form style data.' },
    { q: 'Why do I get a broken percent sign error?', a: 'In a URL a % must be followed by two hex digits. A plain % such as 100% has to be written as 100%25.' },
  ],
};
