import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'hash-generator',
  added: '2026-12-02',
  name: 'Hash generator',
  category: 'dev',
  summary: 'Get MD5, SHA-1, SHA-256, SHA-384, SHA-512 and CRC32 hashes of text or files of any size, computed in your browser.',
  keywords: ['hash', 'md5', 'sha1', 'sha256', 'sha-256', 'sha512', 'sha384', 'crc32', 'checksum', 'md5 generator', 'sha256 generator', 'file hash', 'hash calculator', 'digest', 'fingerprint'],
  accepts: ['application/*', 'image/*', 'video/*', 'audio/*', 'text/*', 'font/*', 'model/*'],
  wave: 1,
  steps: [
    'Type or paste text, or switch to File and drop one or more files.',
    'Pick the algorithms you need. Text hashes update as you type.',
    'Copy any hash, or download them all as a checksums file.',
  ],
  faq: [
    { q: 'Is text hashed as UTF-8?', a: 'Yes. Text is encoded as UTF-8 before hashing, which matches what echo -n "text" | sha256sum gives on Linux and macOS.' },
    { q: 'Can it hash very large files?', a: 'Yes. Files are read in 4 MB pieces in a background worker, so even multi-gigabyte files work without loading them into memory at once. You can cancel at any time.' },
    { q: 'Which algorithm should I use?', a: 'Use SHA-256 or SHA-512 to check that a download is intact or to fingerprint data. MD5 and SHA-1 are broken for security purposes and should only be used to match older published checksums. CRC32 only detects accidental corruption.' },
    { q: 'Are my files uploaded?', a: 'No. Hashing runs in your browser with WebAssembly. Nothing leaves your device.' },
  ],
};
