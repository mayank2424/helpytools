import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'change-video-speed',
  added: '2026-12-02',
  name: 'Change video speed',
  category: 'video',
  summary: 'Speed a video up or slow it down from 0.25x to 4x, keeping the voice at its normal pitch, letting it shift, or removing the sound.',
  keywords: ['speed up video', 'slow motion', 'slow down video', 'fast forward', 'timelapse', 'playback speed', '2x', '0.5x', 'video speed'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
  wave: 1,
  steps: ['Drop one or more videos.', 'Pick a speed and what to do with the sound.', 'Press Change speed and download the result.'],
  faq: [
    { q: 'What does "keep pitch" do?', a: 'It stretches or squeezes the sound in time without changing its pitch, so voices sound natural at 1.5x or 0.75x. "Change pitch" plays the sound faster or slower like a tape, so it gets higher or lower.' },
    { q: 'Why does a sped-up video not have more frames per second?', a: 'At high speeds HelpyTools keeps at most 60 frames per second and drops the extra frames, which keeps the file small and plays smoothly everywhere.' },
    { q: 'Does slow motion add frames?', a: 'No. Slowing down shows each frame for longer; it does not invent in-between frames.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox.' },
};
