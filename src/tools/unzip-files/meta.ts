import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'unzip-files',
  added: '2026-12-02',
  name: 'Unzip files',
  category: 'everyday',
  summary: 'Open a .zip archive in your browser, see every file with its size and folder, and extract one file or all of them.',
  keywords: ['unzip', 'extract zip', 'open zip', 'decompress', 'zip viewer', 'zip opener', 'unpack', 'cbz'],
  accepts: ['application/zip', '.zip', '.cbz'],
  wave: 1,
  steps: [
    'Drop a .zip file. Its contents are listed with sizes and folders.',
    'Extract a single file, or everything at once.',
    'Download the files, or send them straight to another tool.',
  ],
  faq: [
    { q: 'Can it open password protected zips?', a: 'Not yet. Encrypted entries are marked as locked in the list so you know which files need the password in another app.' },
    { q: 'Is there a size limit?', a: 'The zip is opened in your browser\'s memory, so very large archives (several gigabytes) can fail on phones. A few hundred megabytes is fine on most computers.' },
    { q: 'What about RAR, 7z or TAR files?', a: 'Use the Open RAR and 7z files tool, which handles those formats and also zips that use rarer compression methods.' },
  ],
};
