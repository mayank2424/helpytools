import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'heic-to-jpg',
  added: '2026-12-02',
  name: 'HEIC to JPG',
  category: 'image',
  summary: 'Turn iPhone HEIC and HEIF photos into JPG or PNG files that open everywhere, in bulk, keeping or dropping the camera data.',
  keywords: ['heic', 'heif', 'iphone photo', 'heic to jpg', 'heic to jpeg', 'heic to png', 'apple photo', 'convert heic', 'ios', 'hif'],
  accepts: ['image/heic', 'image/heif', '.heic', '.heif', '.hif'],
  outputs: ['image/jpeg', 'image/png'],
  wave: 1,
  steps: ['Drop your HEIC photos, from an iPhone, iPad or Mac.', 'Choose JPG or PNG, and whether to keep the date, camera and location data.', 'Download the converted photos one by one or as a zip.'],
  faq: [
    { q: 'Why do iPhones save HEIC?', a: 'HEIC stores the same photo in roughly half the space of a JPG, but many Windows apps, websites and older devices cannot open it. JPG opens everywhere.' },
    { q: 'Does this work in Chrome and on Windows?', a: 'Yes. The HEIC decoder (libheif) runs in your browser as WebAssembly, so it works in Chrome, Edge, Firefox and Safari without any plugin.' },
    { q: 'What happens to the date and location?', a: 'Choose Keep all to copy the EXIF data (date, camera, location) into the JPG, Keep without location to drop only the GPS position, or Remove all. PNG output carries no EXIF.' },
    { q: 'Is the photo rotated correctly?', a: 'Yes. The rotation stored in the HEIC file is applied to the pixels, and the copied EXIF orientation is reset so no viewer turns it twice.' },
  ],
};
