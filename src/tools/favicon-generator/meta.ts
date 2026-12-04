import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'favicon-generator',
  added: '2026-12-02',
  name: 'Favicon generator',
  category: 'image',
  summary: 'Make favicon.ico, Apple touch and Android icons, a web manifest and the HTML tags from an image or a letter, as one zip.',
  keywords: ['favicon', 'favicon.ico', 'ico', 'apple touch icon', 'site icon', 'webmanifest', 'manifest', 'android chrome icon', 'browser tab icon', 'letter favicon', 'realfavicongenerator'],
  accepts: ['image/*', '.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.avif', '.heic'],
  outputs: ['image/x-icon', 'image/png'],
  wave: 1,
  steps: ['Drop a square logo (SVG or a large PNG is best), or type a letter.', 'Adjust padding, background and shape while watching the 16 pixel preview.', 'Download the zip and paste the HTML tags into your page head.'],
  faq: [
    { q: 'Which files do I actually need?', a: 'favicon.ico covers every browser. apple-touch-icon.png is used when someone adds your site to an iPhone home screen, and the 192 and 512 pixel icons with site.webmanifest cover Android and installable web apps.' },
    { q: 'What sizes are inside favicon.ico?', a: '16, 32 and 48 pixels, stored as PNG inside the ICO, which every current browser reads.' },
    { q: 'Why does the Apple icon have a solid background?', a: 'iOS fills transparent areas of touch icons with black, so the 180 pixel icon is drawn on your background colour (white unless you pick one).' },
    { q: 'I dropped an SVG. Is it included?', a: 'Yes. The original SVG is added as favicon.svg and the HTML tags reference it, so modern browsers get a sharp icon at every size.' },
  ],
};
