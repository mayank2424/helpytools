import type { ToolMeta } from '../../kit/types';

/** Preset of Convert video: MOV in, MP4 out. */
export const meta: ToolMeta = {
  slug: 'mov-to-mp4',
  added: '2026-12-04',
  name: 'MOV to MP4',
  category: 'video',
  base: 'convert-video',
  preset: { to: 'mp4' },
  summary: 'Convert MOV videos from iPhones and cameras to MP4 (H.264) in your browser, often without re-encoding.',
  keywords: ['mov to mp4', 'convert mov', 'quicktime to mp4', 'iphone video to mp4', 'mov converter'],
  wave: 1,
  steps: ['Drop one or more MOV files.', 'MP4 (H.264) is already picked. Keep "Same as source" quality for the fastest result.', 'Press Convert, then download the MP4 files or a zip.'],
  faq: [
    { q: 'Why did my MOV convert in seconds?', a: 'When the video inside the MOV is already H.264 and the sound fits MP4, HelpyTools copies them into the MP4 without re-encoding. That is fast and loses no quality. Pick a quality other than "Same as source" to force a re-encode.' },
    { q: 'Will the MP4 look worse than the MOV?', a: 'Not when the streams are copied. If the video is re-encoded, for example when you pick a quality, some detail can be lost, as with any lossy encode.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
