import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'text-encryption',
  added: '2026-12-04',
  name: 'Encrypt text',
  category: 'security',
  summary: 'Encrypt a message or note with a passphrase (AES-256-GCM) and decrypt it again, entirely in your browser.',
  keywords: ['encrypt text', 'decrypt text', 'aes', 'aes-256', 'aes gcm', 'password protect text', 'secret message', 'encrypt message', 'passphrase', 'pbkdf2', 'argon2', 'cipher', 'encrypt note'],
  wave: 2,
  steps: [
    'Choose Encrypt, type or paste your text and pick a passphrase.',
    'Press Encrypt and copy the block of text that starts with Rk5FQw.',
    'To read it, choose Decrypt, paste the block and enter the same passphrase.',
  ],
  faq: [
    { q: 'What exactly does it do?', a: 'A 256 bit key is derived from your passphrase (UTF-8 after Unicode NFC normalisation) with PBKDF2-HMAC-SHA-256 at 600,000 iterations and a random 16 byte salt, or with Argon2id (64 MiB memory, 3 passes, 1 lane) if you choose it. The text is encrypted with AES-256-GCM using a random 12 byte IV and a 128 bit tag. The 32 byte header is authenticated too.' },
    { q: 'What is in the encrypted text?', a: 'It is base64 of: the 4 bytes FNEC, a version byte (1), a kind byte (1 for text), the key derivation id and its settings, the salt, the IV, then the ciphertext and tag. Because the settings travel with the data, the decrypt side needs only the passphrase.' },
    { q: 'What if I forget the passphrase?', a: 'The text cannot be recovered. There is no reset and no copy of your passphrase anywhere: everything happens on this page and nothing is sent to a server.' },
    { q: 'How strong a passphrase do I need?', a: 'The key derivation only slows guessing down; a short or common passphrase can still be guessed. Use at least five random words, for example from the HelpyTools passphrase generator.' },
  ],
};
