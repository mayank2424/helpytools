import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'checksum-verifier',
  added: '2026-12-02',
  name: 'Checksum verifier',
  category: 'dev',
  summary: 'Drop a file and paste the published checksum to see if it matches. MD5, SHA-1, SHA-256, SHA-384, SHA-512 and CRC32 are detected for you.',
  keywords: ['checksum', 'verify checksum', 'verify download', 'sha256 check', 'md5 check', 'compare hash', 'file integrity', 'hash verify', 'sha256sum', 'md5sum', 'checksum checker', 'iso checksum'],
  accepts: ['application/*', 'image/*', 'video/*', 'audio/*', 'text/*', 'font/*', 'model/*'],
  wave: 1,
  steps: [
    'Drop the file you downloaded.',
    'Paste the checksum from the download page, or open its .sha256 or .md5 file. The algorithm is detected from its length.',
    'See at once whether the file matches, with both hashes side by side.',
  ],
  faq: [
    { q: 'How does it know which algorithm to use?', a: 'From the length of the hash: 8 hex characters is CRC32, 32 is MD5, 40 is SHA-1, 64 is SHA-256, 96 is SHA-384 and 128 is SHA-512. Base64 hashes and Subresource Integrity values such as sha384-... are decoded first. You can also pick the algorithm yourself.' },
    { q: 'Can I paste a whole SHA256SUMS file?', a: 'Yes. Paste the list or open the file, and the line that names your file is used. Both the Linux format (hash, two spaces, name) and the BSD format (SHA256 (name) = hash) work.' },
    { q: 'What does a mismatch mean?', a: 'The file is not byte for byte the one the checksum was made from. The download may be incomplete or corrupted, it may be a different version, or it may have been tampered with. Download it again from the official source before using it.' },
    { q: 'Is my file uploaded?', a: 'No. The file is hashed in a background worker in your browser, in 4 MB pieces, so even very large files work offline.' },
  ],
};
