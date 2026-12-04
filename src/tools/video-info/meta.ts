import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'video-info',
  added: '2026-12-02',
  name: 'Video info',
  category: 'video',
  summary: 'See what is inside a video: container, codecs, resolution, frame rate, bitrate, duration, rotation, tracks and HDR flags, and copy it as JSON.',
  keywords: ['video info', 'metadata', 'mediainfo', 'ffprobe', 'codec', 'frame rate', 'fps', 'bitrate', 'resolution', 'hdr', 'what codec', 'inspect video'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv', 'audio/*', '.m4a', '.mp3', '.wav', '.ogg', '.flac', '.ts'],
  outputs: ['application/json'],
  wave: 1,
  steps: ['Drop one or more videos.', 'Read the container, track and codec details.', 'Copy the details as JSON or download them.'],
  faq: [
    { q: 'How is the frame rate measured?', a: 'From the timestamps of the frames themselves, not from the file’s header, which can be wrong. A video whose frames are not evenly spaced is marked as variable frame rate.' },
    { q: 'What does HDR mean here?', a: 'The video track says it uses a high dynamic range transfer, such as PQ (HDR10) or HLG. The colour primaries and transfer are listed so you can check.' },
    { q: 'Why is "display" size different from "coded" size?', a: 'Phones often store video sideways with a rotation flag, and some videos use non-square pixels. The display size is what you see after rotation and pixel shape are applied.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Reading the file works in any modern browser; the decode check depends on the browser.' },
};
