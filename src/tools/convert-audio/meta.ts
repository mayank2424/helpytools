import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT, AUDIO_OUTPUTS } from './logic';

export const meta: ToolMeta = {
  slug: 'convert-audio',
  added: '2026-12-02',
  name: 'Convert audio',
  category: 'audio',
  summary: 'Convert MP3, WAV, M4A, OGG and FLAC in any direction your browser can encode, with bitrate and sample rate options, in bulk.',
  keywords: ['audio converter', 'mp3', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'flac', 'wav to mp3', 'mp3 to wav', 'm4a to mp3', 'flac to mp3', 'bitrate', 'sample rate'],
  accepts: AUDIO_ACCEPT,
  outputs: AUDIO_OUTPUTS,
  wave: 1,
  related: 'soundlane',
  steps: ['Drop one or more audio files.', 'Pick the format, bitrate, sample rate and channels.', 'Convert, then download the files or one zip.'],
  faq: [
    { q: 'Why is M4A or OGG missing from the list?', a: 'HelpyTools encodes with your browser\'s own encoders. M4A needs an AAC encoder, which Firefox does not offer to web pages, and OGG needs an Opus encoder. The page lists only the formats your browser can write and says which are missing. MP3, WAV and FLAC work everywhere.' },
    { q: 'Does converting MP3 to WAV or FLAC improve quality?', a: 'No. A lossless file keeps exactly what the MP3 still has, so it sounds the same and is much larger. Converting is useful when an editor or device needs WAV or FLAC.' },
    { q: 'Which bitrate should I choose?', a: 'For music, 192 kbps MP3 or AAC is transparent for most listeners, and Opus sounds good from about 128 kbps. For speech, 64 to 96 kbps is plenty.' },
    { q: 'Are my files uploaded?', a: 'No. Decoding and encoding happen in your browser, so the audio never leaves your device.' },
  ],
};
