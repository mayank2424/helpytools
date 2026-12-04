import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'curl-to-fetch',
  added: '2026-12-02',
  name: 'curl to fetch converter',
  category: 'dev',
  summary: 'Convert a curl command into JavaScript fetch() code and Python requests code, with headers, body, form data, auth and cookies carried over.',
  keywords: ['curl to fetch', 'curl to javascript', 'curl to python', 'curl converter', 'convert curl', 'requests', 'fetch api', 'copy as curl', 'http request', 'curl command'],
  wave: 1,
  steps: [
    'Paste a curl command, for example from Copy as cURL in your browser\'s network panel.',
    'Read the fetch() and Python requests versions, updated as you type.',
    'Copy or download the code. Notes list anything that could not carry over.',
  ],
  faq: [
    { q: 'Which curl options does it understand?', a: 'The common ones: -X, -H, -d, --data-raw, --data-binary, --data-urlencode, --json, -F, -u, -b, -A, -e, -G, -I, -m, -k and --url, plus quiet flags like -s and -L. Anything else is listed in the notes rather than silently dropped.' },
    { q: 'Why is there a note about -k?', a: 'curl -k skips TLS certificate checks. Python requests can do the same with verify=False, but fetch in a browser always checks certificates and has no way to turn that off.' },
    { q: 'Does it run the request?', a: 'No. It only rewrites the command as code. Nothing is sent anywhere, so tokens and cookies in the command stay on your device.' },
  ],
};
