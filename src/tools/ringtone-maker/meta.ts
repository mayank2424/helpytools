import type { ToolMeta } from '../../kit/types';
import { AUDIO_ACCEPT } from '../convert-audio/logic';

export const meta: ToolMeta = {
  slug: 'ringtone-maker',
  added: '2026-12-02',
  name: 'Ringtone maker',
  category: 'audio',
  summary: 'Cut up to 40 seconds of any song and save it as an iPhone ringtone (.m4r) or an MP3 for Android, with gentle fades.',
  keywords: ['ringtone', 'iphone ringtone', 'm4r', 'make ringtone', 'custom ringtone', 'android ringtone', 'notification sound', 'alarm sound'],
  accepts: AUDIO_ACCEPT,
  outputs: ['audio/mp4', 'audio/mpeg'],
  wave: 1,
  steps: ['Drop a song or sound.', 'Drag the handles to pick up to 40 seconds and play it to check.', 'Save as .m4r for iPhone or MP3 for Android, then follow the install steps.'],
  faq: [
    { q: 'How do I put the ringtone on my iPhone?', a: 'Connect the iPhone to your Mac with a cable and open Finder. Select the iPhone in the sidebar, then drag the .m4r file onto the iPhone window. On the iPhone, open Settings, Sounds and Haptics, Ringtone, and choose it at the top of the list.' },
    { q: 'Why 40 seconds?', a: 'iPhone ringtones are limited to 40 seconds; longer files do not show up as ringtones. Android has no fixed limit, but short clips work best.' },
    { q: 'Why can\'t I make an .m4r in my browser?', a: 'An .m4r is AAC audio in an MP4 file, and HelpyTools uses the browser\'s own AAC encoder. Firefox does not offer one to web pages. Use Safari, Chrome or Edge on a Mac or Windows PC, or save an MP3 for Android.' },
  ],
};
