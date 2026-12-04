import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'crop-video',
  added: '2026-12-02',
  name: 'Crop video',
  category: 'video',
  summary: 'Crop a video with a box you drag over the picture, with presets for 9:16 Reels and Shorts, 1:1 square, 4:5 and 16:9.',
  keywords: ['crop', 'cut edges', 'reframe', '9:16', 'vertical video', 'reels', 'shorts', 'tiktok', 'square video', '1:1', 'aspect ratio', 'remove black bars'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
  wave: 1,
  steps: ['Drop a video.', 'Pick an aspect such as 9:16, then drag the box (or type its position and size).', 'Press Crop and download the result.'],
  faq: [
    { q: 'Which preset is for Reels, Shorts and TikTok?', a: '9:16, the tall shape phones use when held upright. 1:1 makes a square and 4:5 a slightly tall post.' },
    { q: 'Can I move the box without a mouse?', a: 'Yes. Tab to the crop box and use the arrow keys to move it, or Shift and the arrow keys to make it bigger or smaller. You can also type the exact numbers.' },
    { q: 'Does cropping lose quality?', a: 'The kept area is re-encoded at high quality. The size in pixels is exactly the box you chose, rounded to even numbers as video encoders require.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
