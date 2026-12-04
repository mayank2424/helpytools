import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'wifi-qr-code',
  added: '2026-12-02',
  name: 'WiFi QR code',
  category: 'everyday',
  summary: 'Make a QR code that joins your WiFi network when scanned, plus a printable card with the network name.',
  keywords: ['wifi qr', 'wifi password qr', 'guest wifi', 'qr code', 'share wifi', 'network qr', 'wifi card', 'wireless'],
  outputs: ['image/png'],
  wave: 1,
  steps: [
    'Type the network name and password, and pick the security type.',
    'Check the card. Hide the password on it if you prefer.',
    'Download the PNG or print the card for guests to scan.',
  ],
  faq: [
    { q: 'Which phones can scan it?', a: 'The camera apps on iPhone (iOS 11 and later) and most Android phones (Android 10 and later) recognise WiFi QR codes and offer to join the network.' },
    { q: 'Is my WiFi password sent anywhere?', a: 'No. The QR code is drawn in your browser and the password is not saved, not even in this browser.' },
    { q: 'What if my network name has a semicolon or colon in it?', a: 'Those characters (and backslash, comma and double quote) are escaped with a backslash, as the WiFi QR format requires, so phones read the name correctly.' },
  ],
};
