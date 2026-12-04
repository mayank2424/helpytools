import type { ToolMeta } from '../../kit/types';

/** Preset of Convert video: MP4 in, WebM (VP9) out. */
export const meta: ToolMeta = {
  slug: 'mp4-to-webm',
  added: '2026-12-04',
  name: 'MP4 to WebM',
  category: 'video',
  base: 'convert-video',
  preset: { to: 'webm-vp9' },
  summary: 'Convert MP4 videos to WebM (VP9, or AV1 where your browser can encode it) for the web, in your browser.',
  keywords: ['mp4 to webm', 'convert mp4 to webm', 'webm converter', 'vp9', 'av1', 'video for website'],
  wave: 1,
  steps: ['Drop one or more MP4 files.', 'WebM (VP9) is already picked. Switch to AV1 if it is offered and you want smaller files.', 'Press Convert, then download the WebM files or a zip.'],
  faq: [
    { q: 'Is the video re-encoded?', a: 'Yes. WebM holds VP8, VP9 or AV1 video, not the H.264 found in most MP4 files, so every frame is encoded again.' },
    { q: 'VP9 or AV1?', a: 'Both play in current browsers. AV1 usually gives the smallest file for the same quality but is the slowest to encode. Options this browser cannot encode are not shown.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
