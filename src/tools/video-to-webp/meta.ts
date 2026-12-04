import type { ToolMeta } from '../../kit/types';

/** Preset of Video to GIF: animated WebP picked. */
export const meta: ToolMeta = {
  slug: 'video-to-webp',
  added: '2026-12-04',
  name: 'Video to animated WebP',
  category: 'video',
  base: 'video-to-gif',
  preset: { format: 'webp' },
  summary: 'Turn a clip of a video into an animated WebP image, full colour and usually smaller than a GIF, in your browser.',
  keywords: ['video to webp', 'mp4 to webp', 'animated webp', 'webp maker', 'video to animated image'],
  wave: 1,
  steps: ['Drop a video.', 'Drag the range handles to pick the part you want. Animated WebP is already picked as the format.', 'Press Make WebP and download the file.'],
  faq: [
    { q: 'Why WebP instead of GIF?', a: 'A GIF is limited to 256 colours per frame. Animated WebP keeps full colour and is usually smaller. It plays in current browsers and many apps, but not everywhere a GIF does.' },
    { q: 'Why does the page offer only GIF?', a: 'Animated WebP needs a browser that can encode WebP images. Where it cannot, for example in Safari, the page says so and makes a GIF instead.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
