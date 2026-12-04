import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'secret-scanner',
  added: '2026-12-04',
  name: 'Secret scanner',
  category: 'security',
  summary: 'Find API keys, tokens, passwords and private keys in pasted text or .env, config and log files, then download a redacted copy.',
  keywords: ['secret scanner', 'find api keys', 'leaked keys', 'redact secrets', 'env file', 'credentials scanner', 'aws key', 'github token', 'stripe key', 'openai key', 'private key', 'jwt', 'sanitize logs', 'gitleaks', 'trufflehog'],
  accepts: ['text/*', '.env', '.json', '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf', '.log', '.txt', '.xml', '.properties', '.sh', '.js', '.ts', '.py', '.rb', '.go', '.tf', '.tfvars', '.pem', '.key'],
  outputs: ['text/plain'],
  wave: 2,
  steps: [
    'Paste text, or drop .env, config or log files.',
    'Each likely secret is listed by kind and line, with only its first and last characters shown.',
    'Copy or download the redacted version, where every secret is replaced with a [REDACTED] marker.',
  ],
  faq: [
    { q: 'What does it look for?', a: 'Known formats: AWS access key IDs and secret keys, GitHub, GitLab, npm and Hugging Face tokens, Stripe secret, restricted and webhook keys, Slack tokens and webhooks, OpenAI and Anthropic API keys, Google API keys and OAuth client secrets, SendGrid keys, private key blocks, JSON Web Tokens and passwords inside URLs. It also flags values assigned to names like password, secret, token or api_key, and long random-looking strings.' },
    { q: 'Are my files uploaded?', a: 'No. Scanning is plain pattern matching in this page. Nothing is sent anywhere, which is the point: pasting secrets into an online scanner would leak them.' },
    { q: 'Can it miss a secret?', a: 'Yes. Pattern matching finds well-known formats and obvious assignments, not every possible secret. A short password in free text, or a key in a format it does not know, can slip through. Read the redacted file before you share it.' },
    { q: 'I found a real key. What now?', a: 'Treat it as exposed: revoke or rotate it with the service that issued it, then remove it from the file and from any history (git, chat, tickets) where it was shared.' },
  ],
};
