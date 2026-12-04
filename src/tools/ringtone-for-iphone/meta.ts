import type { ToolMeta } from '../../kit/types';

/** Preset of Ringtone maker: iPhone (.m4r) picked. */
export const meta: ToolMeta = {
  slug: 'ringtone-for-iphone',
  added: '2026-12-04',
  name: 'Make an iPhone ringtone (M4R)',
  category: 'audio',
  base: 'ringtone-maker',
  preset: { phone: 'm4r' },
  summary: 'Cut up to 40 seconds of any song or sound and save it as an .m4r iPhone ringtone, with fades, in your browser.',
  keywords: ['iphone ringtone', 'm4r', 'make m4r', 'mp3 to m4r', 'custom ringtone iphone'],
  wave: 1,
  steps: ['Drop an audio file.', 'Pick up to 40 seconds with the handles. iPhone (.m4r) is already picked.', 'Press Make ringtone, download the .m4r and follow the steps shown to add it to your iPhone.'],
  faq: [
    { q: 'How do I get the .m4r onto my iPhone?', a: 'Connect the iPhone to your Mac with a cable, open Finder, select the iPhone in the sidebar and drag the .m4r onto its window. Then pick it in Settings, Sounds and Haptics, Ringtone.' },
    { q: 'Why is .m4r not offered in my browser?', a: "An .m4r is AAC audio, made with the browser's own AAC encoder. Firefox does not offer one to web pages, so there the page saves an MP3 for Android instead. Use Safari, or Chrome or Edge on a Mac or Windows PC." },
    { q: 'Is my file uploaded?', a: 'No. Everything runs in this browser tab on your device. Nothing is sent anywhere.' },
  ],
};
