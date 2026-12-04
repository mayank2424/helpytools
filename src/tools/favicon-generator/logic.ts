/** Favicon set contents: file names, manifest and HTML. Pure. */

export const PNG_FILES = [
  { name: 'favicon-16x16.png', size: 16 },
  { name: 'favicon-32x32.png', size: 32 },
  { name: 'apple-touch-icon.png', size: 180, opaque: true },
  { name: 'android-chrome-192x192.png', size: 192 },
  { name: 'android-chrome-512x512.png', size: 512 },
];
export const ICO_SIZES = [16, 32, 48];

export function webManifest(name: string, theme: string, background: string): string {
  return `${JSON.stringify({
    name: name || 'My site', short_name: (name || 'Site').slice(0, 12),
    icons: [
      { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    theme_color: theme, background_color: background, display: 'standalone',
  }, null, 2)}\n`;
}

export function htmlSnippet(withSvg: boolean, theme: string): string {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    withSvg ? '<link rel="icon" href="/favicon.svg" type="image/svg+xml">' : '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
    withSvg ? '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">' : '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    `<meta name="theme-color" content="${theme}">`,
  ].join('\n') + '\n';
}

/** Letters for a text favicon: one to three characters, no emoji. Returns an error sentence or null. */
export function checkLetters(t: string): string | null {
  const s = t.trim();
  if (!s) return 'Type one to three letters or numbers.';
  if (/\p{Extended_Pictographic}/u.test(s)) return 'Emoji are not supported, because they look different on every device. Use letters or numbers.';
  if ([...s].length > 3) return 'Use at most three characters so they stay readable at 16 pixels.';
  return null;
}

/** Corner radius in pixels for a shape at a size. */
export function cornerRadius(shape: 'square' | 'rounded' | 'circle', size: number): number {
  return shape === 'circle' ? size / 2 : shape === 'rounded' ? Math.round(size * 0.2) : 0;
}
