import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'jwt-decoder',
  added: '2026-12-02',
  name: 'JWT decoder',
  category: 'dev',
  summary: 'Decode a JSON Web Token to read its header and payload, see exp and iat as real dates, and check whether it has expired.',
  keywords: ['jwt', 'decode jwt', 'jwt decoder', 'json web token', 'bearer token', 'jwt parser', 'token expiry', 'id token', 'access token', 'jwt.io'],
  wave: 1,
  steps: [
    'Paste a JWT, with or without the Bearer prefix.',
    'Read the header, the payload and every claim, with times shown as dates.',
    'See at a glance whether the token has expired. Signatures are not checked.',
  ],
  faq: [
    { q: 'Does this verify the signature?', a: 'No. It only decodes the token. Anyone can create a token with any payload, so never trust a token because it decodes here. Verify signatures on your server with the right key.' },
    { q: 'Is it safe to paste a real token?', a: 'The token is decoded in your browser and never sent anywhere. Even so, treat live tokens like passwords and prefer expired or test tokens when you can.' },
    { q: 'Why can it not read my token?', a: 'Encrypted tokens (JWE, with five parts) hide their payload and need the key. Other errors usually mean the token was cut off when copied.' },
  ],
};
