import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'env-diff',
  added: '2026-12-02',
  name: 'Env file diff',
  category: 'dev',
  summary: 'Compare two .env files and see which variables were added, removed or changed, with secret values hidden until you choose to show them.',
  keywords: ['env diff', 'compare env files', 'dotenv', '.env', 'environment variables', 'missing env vars', 'env example', 'config diff', 'compare .env.example', 'secrets'],
  accepts: ['.env', 'text/plain', '.txt'],
  wave: 1,
  steps: [
    'Paste or open two .env files, for example .env.example on the left and your .env on the right.',
    'See every variable that was added, removed or changed. Values stay masked unless you press Show values.',
    'Copy or download the list of differences.',
  ],
  faq: [
    { q: 'Are my secrets safe?', a: 'They never leave your browser: there is no upload and the page makes no network requests. Values are also masked on screen by default, showing only their length, so you can share your screen safely.' },
    { q: 'Which .env syntax does it understand?', a: 'The common dotenv rules: KEY=value lines, an optional export in front, # comments, inline comments after a space, single, double or backtick quotes, \\n escapes inside double quotes, and quoted values that span several lines.' },
    { q: 'What if a key appears twice?', a: 'The last one wins, as in most dotenv loaders, and the tool warns you about the duplicate.' },
  ],
};
