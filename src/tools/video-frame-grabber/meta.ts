import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'video-frame-grabber',
  added: '2026-12-02',
  name: 'Video frame grabber',
  category: 'video',
  summary: 'Scrub through a video frame by frame and save stills as PNG or JPG, or grab a frame every few seconds as images or one contact sheet.',
  keywords: ['frame grabber', 'screenshot video', 'extract frames', 'video to image', 'video to jpg', 'video to png', 'thumbnail', 'still', 'contact sheet', 'capture frame'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['image/png', 'image/jpeg'],
  wave: 1,
  steps: ['Drop a video.', 'Scrub to the frames you want and add them, or choose every N seconds.', 'Press Save frames to get PNG or JPG files or a contact sheet.'],
  faq: [
    { q: 'Are the frames full resolution?', a: 'Yes. Each frame is decoded from the video at its full display size, rotation applied, and saved without scaling. Contact sheets use smaller thumbnails.' },
    { q: 'How do I step exactly one frame?', a: 'Use the Previous frame and Next frame buttons, or focus the position slider and press the arrow keys.' },
    { q: 'PNG or JPG?', a: 'PNG is lossless and larger; JPG is much smaller and fine for sharing.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
