import type { ToolMeta } from '../../kit/types';

/** Preset of Compress video: target size 25 MB. */
// Gmail limit: "For personal Gmail accounts, the limit is 25 MB." https://support.google.com/mail/answer/6584 (read 2026-12-04).
export const meta: ToolMeta = {
  slug: 'compress-video-for-email',
  added: '2026-12-04',
  name: 'Compress video for email',
  category: 'video',
  base: 'compress-video',
  preset: { size: 25 },
  summary: 'Shrink a video to 25 MB, the Gmail attachment limit for personal accounts, so it fits in an email. Runs in your browser.',
  keywords: ['compress video to 25mb', '25mb video', 'reduce video size', 'shrink video', 'compress video for email', 'gmail attachment limit', 'email video'],
  wave: 1,
  steps: ['Drop one or more videos.', 'Target file size is already set to 25 MB. Check the estimate, and change the resolution if you like.', 'Press Compress, then download the smaller files.'],
  faq: [
    { q: 'Why 25 MB?', a: 'Google says the attachment limit for personal Gmail accounts is 25 MB. Work and school accounts have limits set by their administrator, and other email services set their own, so change the target if yours differs.' },
    { q: 'Will the video still look good at 25 MB?', a: 'That depends on its length. HelpyTools divides 25 MB by the length to get a bitrate and lowers the resolution when needed. The page shows an estimate first and warns when the target is too small for a usable picture.' },
    { q: 'What if it still comes out over the target?', a: 'HelpyTools encodes again at a lower rate when the first pass is too big. If the result is still over, the page tells you by how much; try a lower resolution.' },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
