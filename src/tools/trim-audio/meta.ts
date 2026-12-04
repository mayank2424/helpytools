import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT, AUDIO_OUTPUTS } from '../convert-audio/logic';

export const meta: ToolMeta = {
  slug: 'trim-audio',
  added: '2026-12-02',
  name: 'Trim audio',
  category: 'audio',
  summary: 'Cut an MP3, WAV, M4A or other audio file on a waveform with draggable handles, exact times, zoom and optional fades.',
  keywords: ['cut audio', 'audio cutter', 'trim mp3', 'cut mp3', 'crop audio', 'clip audio', 'shorten audio', 'remove part of audio', 'waveform editor'],
  accepts: AUDIO_ACCEPT,
  outputs: AUDIO_OUTPUTS,
  wave: 1,
  related: 'soundlane',
  steps: ['Drop an audio file to see its waveform.', 'Drag the handles or type exact start and end times, then play the selection.', 'Keep or remove the selection, add fades if you like, and save.'],
  faq: [
    { q: 'Can I remove a section from the middle?', a: 'Yes. Choose "Remove selection" and HelpyTools joins the parts before and after it with a 10 ms crossfade so there is no click.' },
    { q: 'Is the cut exact?', a: 'Yes, to the sample. HelpyTools decodes the audio and cuts at the times you set, then encodes the result again. Lossy formats such as MP3 are re-encoded at a high bitrate.' },
    { q: 'Does it work with long recordings?', a: 'Yes. The waveform is built in a background worker from the decoded audio, so even an hour-long file draws in seconds on a laptop. Very long selections need more memory to save.' },
  ],
};
