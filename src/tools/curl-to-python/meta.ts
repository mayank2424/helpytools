import type { ToolMeta } from '../../kit/types';

/** Preset of curl-to-fetch: curl converter showing Python requests first. */
export const meta: ToolMeta = {
  slug: 'curl-to-python',
  added: '2026-12-04',
  name: 'curl to Python requests',
  category: 'dev',
  base: 'curl-to-fetch',
  preset: { first: 'python' },
  summary: 'Convert a curl command into Python requests code, with headers, JSON body, form data, auth and cookies carried over.',
  keywords: ['curl to python', 'curl to python requests', 'convert curl to python', 'python requests from curl', 'curl converter python'],
  wave: 1,
  steps: [
    'Paste a curl command, for example from your browser\'s Copy as cURL.',
    'Read the Python requests code, shown first, with fetch() code next to it.',
    'Copy the code or download it as request.py.',
  ],
  faq: [
    { q: 'What does the Python code need?', a: 'The requests library (pip install requests). The code imports it, sends the request and prints the status code and the response text.' },
    { q: 'How is a JSON body sent?', a: 'When the body is valid JSON it becomes a Python dict passed as json=, and requests sets the Content-Type header itself, so that header is left out of the headers dict.' },
    { q: 'What happens to -k, -m and -u?', a: '-k becomes verify=False, -m becomes timeout= in seconds and -u becomes auth=(user, password). Options with no requests equivalent are listed in the notes.' },
    { q: 'Does it run the request?', a: 'No. It only rewrites the command as code. Nothing is sent, so tokens and cookies in the command stay on your device.' },
  ],
};
