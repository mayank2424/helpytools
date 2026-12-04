import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'code-to-image',
  added: '2026-12-04',
  name: 'Code to image',
  category: 'image',
  summary: 'Turn a code snippet into a clean, shareable picture with a window frame, a theme and light syntax colouring, then download or copy the PNG.',
  keywords: ['code to image', 'code screenshot', 'code snippet image', 'share code', 'code picture', 'carbon alternative', 'code for slides', 'code for social', 'snippet to png', 'beautiful code screenshot'],
  outputs: ['image/png'],
  wave: 1,
  steps: [
    'Paste your code.',
    'Pick a theme, the padding and whether to show a window title.',
    'Download the PNG, or copy it straight into a post, slide or doc.',
  ],
  faq: [
    { q: 'Which languages are coloured?', a: 'The colouring is light and language neutral: comments, strings, numbers and common keywords from popular languages. It is made to look good in a picture, not to be a full syntax highlighter.' },
    { q: 'How sharp is the picture?', a: 'It is drawn at twice the size shown, so it stays crisp on high resolution screens and when a social network scales it.' },
    { q: 'Is there a length limit?', a: 'The picture uses the first 120 lines. Short snippets of 5 to 25 lines read best when shared.' },
  ],
};
