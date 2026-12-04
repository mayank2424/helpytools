import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'resize-video',
  added: '2026-12-02',
  name: 'Resize video',
  category: 'video',
  summary: 'Change a video’s resolution to 2160p, 1080p, 720p, 480p or a custom size, keeping the aspect ratio, for many files at once.',
  keywords: ['resize', 'scale', 'resolution', 'downscale', '1080p', '720p', '480p', '4k', 'change size', 'smaller resolution', 'dimensions'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
  wave: 1,
  steps: ['Drop one or more videos.', 'Pick a preset such as 720p, or type a custom size.', 'Press Resize and download the result.'],
  faq: [
    { q: 'What does 1080p mean for a vertical video?', a: 'Presets set the short side: a landscape video becomes 1920x1080 and a phone video held upright becomes 1080x1920. The aspect ratio is kept.' },
    { q: 'Will it make my video bigger?', a: 'Presets never upscale: a 720p video stays 720p when you pick 1080p. A custom size can upscale if you ask for it, but that adds no detail.' },
    { q: 'Why are sizes always even numbers?', a: 'Most video encoders, including H.264, need even widths and heights, so HelpyTools rounds to the nearest even number.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
