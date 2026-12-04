import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'zip-files',
  added: '2026-12-02',
  name: 'Zip files',
  category: 'everyday',
  summary: 'Put files or a whole folder into one .zip archive on your device, with the compression level you choose.',
  keywords: ['zip', 'compress', 'archive', 'make zip', 'create zip', 'combine files', 'compress folder', 'zip folder'],
  accepts: [],
  outputs: ['application/zip'],
  wave: 1,
  steps: [
    'Drop files, or add a whole folder. Folder paths are kept inside the zip.',
    'Pick a compression level from 0 (store only, fastest) to 9 (smallest).',
    'Press Create zip and download it. Nothing leaves your device.',
  ],
  faq: [
    { q: 'Which compression level should I use?', a: 'Level 6 is a good balance. Level 9 is a little smaller and slower. Level 0 only stores the files, which is fastest and fine for photos, videos and other files that are already compressed.' },
    { q: 'Why did my photos not get smaller?', a: 'JPEG, PNG, MP4, MP3 and similar formats are already compressed, so zipping them saves almost nothing. With the "store media as is" option on, they are stored without compression to save time.' },
    { q: 'Can I add a password?', a: 'Not yet. The zip is a standard archive that opens on any computer without extra software.' },
  ],
};
