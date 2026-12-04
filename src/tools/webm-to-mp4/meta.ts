import type { ToolMeta } from '../../kit/types';

/** Preset of Convert video: WebM in, MP4 out. */
export const meta: ToolMeta = {
  slug: 'webm-to-mp4',
  added: '2026-12-04',
  name: 'WebM to MP4',
  category: 'video',
  base: 'convert-video',
  preset: { to: 'mp4' },
  summary: 'Convert WebM videos (VP8, VP9 or AV1) to MP4 with H.264 so they play on iPhones, TVs and in editors.',
  keywords: ['webm to mp4', 'convert webm', 'webm converter', 'vp9 to h264', 'screen recording to mp4'],
  wave: 1,
  steps: ['Drop one or more WebM files.', 'MP4 (H.264) is already picked. Choose a quality if you want a smaller file.', 'Press Convert, then download the MP4 files or a zip.'],
  faq: [
    { q: 'Why does WebM to MP4 take longer than MOV to MP4?', a: 'WebM video is VP8, VP9 or AV1, which the MP4 output here does not carry, so every frame is re-encoded to H.264. How long it takes depends on your device and the video length.' },
    { q: 'Will the file get bigger?', a: 'It can. VP9 and AV1 are more efficient than H.264, so an MP4 at similar quality is often larger. Pick a lower quality to keep it small.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
