import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'trim-video',
  added: '2026-12-02',
  name: 'Trim and cut video',
  category: 'video',
  summary: 'Trim a video with draggable in and out points on a thumbnail timeline, frame by frame, and keep or cut out several parts at once.',
  keywords: ['trim', 'cut', 'clip', 'split', 'shorten', 'remove part', 'cut out', 'video cutter', 'trimmer', 'in and out points', 'segments'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
  wave: 1,
  steps: ['Drop a video.', 'Drag the handles (or type times, or use the arrow keys) to mark the parts to keep or to remove.', 'Press Trim and download the result.'],
  faq: [
    { q: 'What is the difference between exact and fast?', a: 'Exact re-encodes the video so the cut lands on the frame you picked. Fast copies the video without re-encoding, which is instant and lossless, but the start can move back to the nearest key frame (often up to a couple of seconds earlier).' },
    { q: 'How do I cut out the middle of a video?', a: 'Choose "Remove selected parts", then mark the part you don’t want. Everything else is joined together.' },
    { q: 'Can I move a handle one frame at a time?', a: 'Yes. Focus a handle with Tab, then use the arrow keys for one frame, Shift and an arrow key for one second, and Home or End to jump to the limits.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
