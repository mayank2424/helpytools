import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'app-icon-generator',
  added: '2026-12-02',
  name: 'App icon generator',
  category: 'image',
  summary: 'Make an iOS AppIcon set with Contents.json, a macOS .icns and iconset, and Android launcher icons from one 1024 pixel image.',
  keywords: ['app icon', 'appiconset', 'xcode icon', 'icns', 'iconset', 'ios icon', 'macos icon', 'android icon', 'mipmap', 'ic_launcher', 'launcher icon', 'iconutil'],
  accepts: ['image/*', '.png', '.jpg', '.jpeg', '.webp', '.svg', '.heic', '.avif'],
  outputs: ['image/png', 'image/icns'],
  wave: 1,
  steps: ['Drop a square image, ideally 1024 × 1024 pixels or an SVG.', 'Pick the platforms and check the rounded previews.', 'Download the zip and drag the folders into Xcode or Android Studio.'],
  faq: [
    { q: 'Should I round the corners myself?', a: 'No for iOS: give a square, opaque image and iOS applies its own mask (the preview shows roughly how). For macOS, tick the macOS shape option to get the standard rounded square with a margin, since macOS shows icons as you draw them.' },
    { q: 'Which iOS set should I pick?', a: 'Xcode 14 and later accept a single 1024 pixel image and make the rest. Choose All sizes for older projects or if you want every size in the asset catalog.' },
    { q: 'How was the .icns made?', a: 'By HelpyTools’s own encoder in your browser, using the same element types as Apple’s iconutil (PNG for the larger sizes, ARGB for 16 and 32 pixels). The AppIcon.iconset folder is included too, so you can rebuild it with iconutil -c icns.' },
    { q: 'Does it make Android adaptive icons?', a: 'It makes the classic ic_launcher and ic_launcher_round PNGs for every density and a 512 pixel Play Store icon. Adaptive icons need separate foreground and background layers, which you set up in Android Studio.' },
  ],
};
