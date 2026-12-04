import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'remove-exif',
  added: '2026-12-02',
  name: 'Remove EXIF and location',
  category: 'image',
  summary: 'Strip GPS location, camera details and other hidden metadata from JPG, PNG, WebP and HEIC photos, without re-encoding, and see what was removed.',
  keywords: ['exif', 'remove exif', 'metadata', 'gps', 'location', 'strip metadata', 'privacy', 'geotag', 'scrub', 'xmp', 'iptc', 'remove location'],
  accepts: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/avif', '.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.avif'],
  outputs: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/avif'],
  wave: 1,
  steps: ['Drop the photos you want to share.', 'See what each one gives away, with any location highlighted.', 'Download the cleaned copies. The picture itself is untouched.'],
  faq: [
    { q: 'Is the photo re-compressed?', a: 'No. The metadata blocks are cut out of the file and the image data is copied byte for byte, so quality is exactly the same and the file usually gets slightly smaller.' },
    { q: 'What is removed?', a: 'EXIF (camera, settings, dates, GPS location, serial numbers), XMP, IPTC, comments, PNG text chunks and anything stored after the end of a JPG. Colour profiles are kept so colours look the same.' },
    { q: 'Why is there still an orientation tag in my JPG?', a: 'If a photo is stored sideways, the orientation tag is what turns it upright. With Keep orientation on, only that one tag is written back. Turn it off to remove everything; the photo may then show sideways.' },
    { q: 'How do I know the location is really gone?', a: 'After cleaning, each file is read again and checked for GPS data. The statement says so for every file.' },
  ],
};
