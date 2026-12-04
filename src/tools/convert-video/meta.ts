import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'convert-video',
  added: '2026-12-02',
  name: 'Convert video',
  category: 'video',
  summary: 'Convert MP4, MOV, WebM and MKV videos to MP4 (H.264) or WebM (VP9 or AV1) with the browser’s own encoders, many files at once.',
  keywords: ['convert', 'mov to mp4', 'webm to mp4', 'mp4 to webm', 'mkv to mp4', 'h264', 'vp9', 'av1', 'transcode', 'video converter', 'change format'],
  accepts: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', '.mp4', '.m4v', '.mov', '.webm', '.mkv'],
  outputs: ['video/mp4', 'video/webm'],
  wave: 1,
  steps: ['Drop one or more videos (MP4, MOV, WebM or MKV).', 'Pick MP4 or WebM and a quality.', 'Press Convert, then download the files or a zip.'],
  faq: [
    { q: 'Why was my MOV converted so quickly?', a: 'When the video and sound inside are already in a format MP4 can hold (for example H.264 and AAC from an iPhone or a camera), HelpyTools copies them into the new file without re-encoding. That takes seconds and loses no quality. Pick a quality other than "Same as source" to force a re-encode.' },
    { q: 'Which format should I choose?', a: 'MP4 with H.264 plays almost everywhere: phones, TVs, editors and chat apps. WebM is smaller for the same quality and plays in browsers; AV1 is the smallest but the slowest to encode.' },
    { q: 'Can it open AVI, WMV or FLV?', a: 'Not here: browsers have no decoders for those. Use Convert legacy video, which runs FFmpeg in your browser instead (slower, but it handles old formats).' },
    { q: 'Is my video uploaded?', a: 'No. The file is read and encoded on your device by the browser’s built-in encoders. Nothing leaves the page.' },
  ],
  browsers: { needs: 'WebCodecs', note: 'Works in recent Chrome, Edge, Safari and Firefox. Options a browser can’t encode are turned off.' },
};
