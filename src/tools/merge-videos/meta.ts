import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'merge-videos',
  added: '2026-12-04',
  name: 'Merge videos',
  category: 'video',
  summary: 'Join two or more video clips into one MP4 or WebM in the order you set, fitting clips of different sizes without cropping or stretching.',
  keywords: ['merge videos', 'join videos', 'combine videos', 'concatenate video', 'video joiner', 'append video', 'stitch videos', 'merge mp4', 'combine clips'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['video/mp4', 'video/webm'],
  wave: 2,
  steps: ['Drop two or more clips.', 'Drag them into order and pick the output size, format and quality.', 'Press Merge videos and download the joined file.'],
  faq: [
    { q: 'What happens when clips have different sizes?', a: 'Every clip is scaled to fit whole inside the output frame, keeping its shape. Where a clip has a different shape from the frame you get bars at the sides or top and bottom; nothing is cropped or stretched. The page shows the output size before you merge.' },
    { q: 'Is the video re-encoded?', a: 'Only when it has to be. If every clip has the same codec, size and settings (for example parts recorded on the same phone), they are joined without re-encoding, which is fast and lossless. Otherwise the clips are encoded again with your browser\'s own encoder.' },
    { q: 'What if one clip has no sound?', a: 'Its part of the merged video is silent, and the sound of the other clips stays in step.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
