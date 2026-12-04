import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'base64',
  added: '2026-12-02',
  name: 'Base64 encode and decode',
  category: 'dev',
  summary: 'Encode text or any file to Base64 and decode Base64 back to text or the original file, with a URL-safe option.',
  keywords: ['base64', 'base64 encode', 'base64 decode', 'base64 to image', 'image to base64', 'data url', 'data uri', 'url safe base64', 'base64url', 'btoa', 'atob', 'decode base64 to file'],
  outputs: ['text/plain', 'application/octet-stream'],
  wave: 1,
  steps: [
    'Choose Encode or Decode, then Text or File.',
    'Type or paste text, or drop a file. Turn on URL-safe for tokens and URLs.',
    'Copy the result, or download the decoded file. Images preview right on the page.',
  ],
  faq: [
    { q: 'What does URL-safe mean?', a: 'URL-safe Base64 (base64url, RFC 4648 section 5) uses - and _ instead of + and / and drops the = padding, so the result can sit in a URL or a JWT without escaping. Decoding here accepts both forms.' },
    { q: 'Can I turn a Base64 string back into an image or PDF?', a: 'Yes. Paste the Base64 (or a full data: URL) in Decode mode. If it is not text, the tool detects common file types such as PNG, JPEG, GIF, WebP, PDF and ZIP from their first bytes and offers the file for download.' },
    { q: 'Why is the Base64 bigger than my file?', a: 'Base64 writes every 3 bytes as 4 characters, so the output is about a third larger than the input.' },
    { q: 'Are my files uploaded?', a: 'No. Encoding and decoding happen in your browser, and big files are handled in a background worker.' },
  ],
};
