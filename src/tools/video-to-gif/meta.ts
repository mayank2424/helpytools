import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'video-to-gif',
  added: '2026-12-02',
  name: 'Video to GIF',
  category: 'video',
  summary: 'Turn part of a video into a GIF with a shared, optimised colour palette, choosing range, frame rate, width and loop, with a size estimate first.',
  keywords: ['video to gif', 'mp4 to gif', 'gif maker', 'make gif', 'animated gif', 'mov to gif', 'webm to gif', 'animated webp', 'reaction gif'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['image/gif', 'image/webp'],
  wave: 1,
  steps: ['Drop a video and drag the handles to the part you want.', 'Pick the frame rate, width, loop and colours; the size estimate updates.', 'Press Make GIF and download it.'],
  faq: [
    { q: 'How do I make the GIF smaller?', a: 'Shorten the range, lower the width, lower the frame rate or use fewer colours. Width matters most: halving it makes the GIF about four times smaller.' },
    { q: 'Why is the colour sometimes banded?', a: 'A GIF can show at most 256 colours. HelpyTools builds one palette from frames across your range so colours stay steady between frames, but smooth gradients can still band.' },
    { q: 'What is animated WebP?', a: 'A newer animated image format with full colour that is usually smaller than GIF. It plays in current browsers and many apps. It appears here only when your browser can encode WebP.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox. Animated WebP needs a browser that can encode WebP images.' },
};
