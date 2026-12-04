import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'image-to-base64',
  added: '2026-12-02',
  name: 'Image to Base64',
  category: 'image',
  summary: 'Turn an image into a Base64 data URL with ready-to-paste CSS, HTML and Markdown, or paste Base64 to get the image file back.',
  keywords: ['base64', 'data uri', 'data url', 'image to base64', 'base64 to image', 'embed image', 'inline image', 'css background', 'encode', 'decode'],
  accepts: ['image/*', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.avif', '.ico', '.bmp'],
  outputs: ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml'],
  wave: 1,
  steps: ['Drop an image, or switch to Base64 to image and paste text.', 'Copy the data URL, CSS, HTML or Markdown you need.', 'Or download the decoded image file.'],
  faq: [
    { q: 'Why is the Base64 bigger than the file?', a: 'Base64 writes every 3 bytes as 4 characters, so the text is about a third larger than the file. It suits small icons and images; large photos are better linked as files.' },
    { q: 'What can I paste to decode?', a: 'A full data URL, raw Base64, or either inside CSS url("...") or an <img src="..."> tag. Spaces and line breaks are ignored, and URL-safe Base64 works too.' },
    { q: 'Is the image uploaded to be encoded?', a: 'No. Encoding and decoding happen in this tab.' },
  ],
};
