import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'rotate-video',
  added: '2026-12-02',
  name: 'Rotate video',
  category: 'video',
  summary: 'Rotate a video 90, 180 or 270 degrees or flip it, instantly with a rotation flag where the format allows, or by re-encoding.',
  keywords: ['rotate', 'turn', 'flip', 'mirror', 'sideways video', 'upside down', '90 degrees', 'portrait', 'landscape', 'orientation'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
  wave: 1,
  steps: ['Drop one or more videos.', 'Choose a turn or a flip, and fast or re-encode.', 'Press Rotate and download the result.'],
  faq: [
    { q: 'What is the difference between fast and re-encode?', a: 'MP4 and MOV files can carry a rotation flag that tells players how to turn the picture. Fast mode only changes that flag, so it takes a moment and loses no quality. Re-encode turns the pixels themselves, which works in every player and editor but takes longer.' },
    { q: 'Why did my WebM file get re-encoded?', a: 'WebM and MKV have no rotation flag, so the picture has to be turned and encoded again.' },
    { q: 'Are flips re-encoded?', a: 'Yes. Many players ignore flip flags, so flips are always applied to the pixels.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
