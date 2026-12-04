import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT, AUDIO_OUTPUTS } from '../convert-audio/logic';

export const meta: ToolMeta = {
  slug: 'change-audio-speed',
  added: '2026-12-02',
  name: 'Change audio speed and pitch',
  category: 'audio',
  summary: 'Speed up or slow down audio with or without keeping the pitch, or shift the pitch by semitones without changing the length.',
  keywords: ['speed up audio', 'slow down audio', 'audio speed changer', 'pitch shifter', 'change pitch', 'tempo', 'nightcore', 'slowed', 'transpose', 'semitones'],
  accepts: AUDIO_ACCEPT,
  outputs: AUDIO_OUTPUTS,
  wave: 1,
  steps: ['Drop one or more audio files.', 'Set the speed, choose whether to keep the pitch, and shift semitones if you want.', 'Apply, listen, and download.'],
  faq: [
    { q: 'How good is the quality?', a: 'Without "Keep pitch" the audio is simply resampled, like a tape running faster, which is clean. Keeping the pitch uses WSOLA time stretching: fine for speech and practice, but at big changes music can sound smeared or slightly echoey. Changes within about 25% sound most natural. Dedicated desktop editors can do better on dense music.' },
    { q: 'What speeds are allowed?', a: 'From 0.5x to 2x when keeping the pitch, and from 0.25x to 4x when the pitch is allowed to move.' },
    { q: 'How do I change the pitch only?', a: 'Leave speed at 1x, keep the pitch, and set the semitones. Twelve semitones is one octave.' },
  ],
};
