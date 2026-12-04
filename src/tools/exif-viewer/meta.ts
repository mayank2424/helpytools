import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'exif-viewer',
  added: '2026-12-02',
  name: 'EXIF viewer',
  category: 'image',
  summary: 'See the camera, lens, settings, date and GPS location hidden in a photo, plus every EXIF, XMP and IPTC field, without uploading it.',
  keywords: ['exif', 'exif viewer', 'metadata', 'photo info', 'camera settings', 'gps', 'where was this taken', 'location', 'xmp', 'iptc', 'exif reader', 'shutter speed', 'iso'],
  accepts: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/avif', 'image/tiff', '.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.avif', '.tif', '.tiff'],
  wave: 1,
  steps: ['Drop a photo straight from a camera or phone.', 'Read the camera, settings, date and location at the top.', 'Open the groups below for every field, or copy them all as JSON.'],
  faq: [
    { q: 'Why is there no map?', a: 'Showing a map would mean loading tiles from a map server, which would tell that server where your photo was taken. The coordinates are shown as text, and you can open them in a map yourself if you choose.' },
    { q: 'Why does my photo have no EXIF?', a: 'Many apps and websites strip metadata when you share or save a photo, and screenshots usually never had any. Originals straight from a camera or phone keep it.' },
    { q: 'Which files work?', a: 'JPG, HEIC and HEIF, AVIF, PNG, WebP and TIFF. Camera RAW files are not read here.' },
  ],
};
