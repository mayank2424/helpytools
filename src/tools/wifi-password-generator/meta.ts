import type { ToolMeta } from '../../kit/types';

/** Preset of Password generator: letters and digits, no look-alikes, easy to type on a TV or console. */
export const meta: ToolMeta = {
  slug: 'wifi-password-generator',
  added: '2026-12-04',
  name: 'Wi-Fi password generator',
  category: 'dev',
  base: 'password-generator',
  preset: { length: 20, symbols: false, avoid: true },
  summary: 'Make a strong Wi-Fi password from letters and digits without look-alike characters, so guests can type it easily.',
  keywords: ['wifi password generator', 'wi-fi password', 'wpa2 password', 'router password', 'wireless password', 'network key generator'],
  wave: 1,
  steps: ['Letters and digits, 20 characters, with look-alikes removed are already set.', 'Adjust the length or add symbols if your devices cope with them.', 'Copy the password into your router\'s Wi-Fi settings.'],
  faq: [
    { q: 'Why no symbols by default?', a: 'Wi-Fi passwords often get typed on phones, TVs and game consoles, where symbols are slow to find. Twenty letters and digits are still about 116 bits, far beyond guessing.' },
    { q: 'Why leave out I, l, 1, O, 0 and o?', a: 'They are easy to misread when someone copies the password from a note or a screen. Dropping them costs very little strength.' },
    { q: 'Is the password sent anywhere?', a: 'No. It is made in this page with the browser\'s secure random generator and never leaves your device.' },
  ],
};
