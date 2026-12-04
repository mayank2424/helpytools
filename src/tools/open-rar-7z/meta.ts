import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'open-rar-7z',
  added: '2026-12-02',
  name: 'Open RAR and 7z files',
  category: 'everyday',
  summary: 'Open .rar, .7z, .tar, .tar.gz and other archives in your browser, list what is inside and extract files, without installing anything.',
  keywords: ['rar', '7z', '7zip', 'unrar', 'extract rar', 'open 7z', 'tar', 'tar.gz', 'tgz', 'gz', 'bz2', 'xz', 'archive opener', 'cbr'],
  accepts: ['.rar', '.7z', '.tar', '.gz', '.tgz', '.bz2', '.tbz2', '.xz', '.txz', '.zip', '.cbr', '.cb7', '.cbz', '.iso'],
  wave: 1,
  engine: { name: 'libarchive', approxMB: 1.1 },
  steps: [
    'Download the archive engine once (about 1.1 MB). It then works offline.',
    'Drop a .rar, .7z, .tar, .tar.gz or similar archive. Its files are listed.',
    'Extract one file or all of them, then download or send them on.',
  ],
  faq: [
    { q: 'Which formats can it open?', a: 'It uses libarchive, the library behind the tar command on macOS and BSD. It reads RAR (versions 4 and 5), 7z, TAR, ZIP, ISO and CPIO archives, and gzip, bzip2 and xz compressed files.' },
    { q: 'Can it open password protected archives?', a: 'Not yet. If an archive is encrypted the tool says so instead of showing broken files.' },
    { q: 'Can it create RAR or 7z files?', a: 'No, it only opens them. To make an archive, use the Zip files tool: a .zip opens everywhere without extra software.' },
  ],
};
