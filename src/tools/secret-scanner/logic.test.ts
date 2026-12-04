import { describe, it, expect } from 'vitest';
import { scan, redact, mask, entropy } from './logic';

// Fake values in the right formats. The AWS pair is Amazon's own documentation example.
const ENV = [
  'AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE',
  'aws_secret_access_key = wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  'GITHUB_TOKEN=ghp_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8',
  'STRIPE_KEY=sk_live_' + '4eC39HqLyjWDarjtT1zdp7dc',
  'OPENAI_API_KEY=sk-proj-' + 'Ab12Cd34Ef56Gh78Ij90Kl12Mn34Op56',
  'ANTHROPIC_API_KEY=sk-ant-api03-' + 'Zx98Yw76Vu54Ts32Rq10Po98Nm76Lk54',
  'SLACK=xoxb-' + '123456789012-1234567890123-AbCdEfGhIjKlMnOpQrStUvWx',
  'GOOGLE=AIza' + 'SyD-9tSrke72PouQMnMX-a7eZSW0jkFMBWY',
  'DATABASE_URL=postgres://admin:S3cr3tPa55@db.internal:5432/app',
  'DB_PASSWORD=hunter2hunter2',
  'PLACEHOLDER_TOKEN=changeme',
  'EMPTY_SECRET=${SECRET_FROM_VAULT}',
  'DEBUG=true',
].join('\n');

describe('secret scanner', () => {
  it('finds well-known formats with line numbers', () => {
    const f = scan(ENV);
    expect(f.map((x) => [x.rule, x.line])).toEqual([
      ['aws-access-key', 1], ['aws-secret', 2], ['github-token', 3], ['stripe-secret', 4], ['openai', 5], ['anthropic', 6],
      ['slack-token', 7], ['google-api', 8], ['url-password', 9], ['assignment', 10],
    ]);
    expect(f.find((x) => x.rule === 'url-password')!.value).toBe('S3cr3tPa55');
  });

  it('finds private keys, JWTs and random strings', () => {
    const text = 'key:\n-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAA\n-----END OPENSSH PRIVATE KEY-----\n'
      + 'auth eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U\n'
      + 'blob 9fK2mQ7xL4pV8nR3tY6wZ1aB5cD0eG2hJ4kM7';
    const f = scan(text);
    expect(f.map((x) => x.rule)).toEqual(['private-key', 'jwt', 'entropy']);
    expect(redact(text, f)).toBe('key:\n-----BEGIN OPENSSH PRIVATE KEY-----\n[REDACTED private key]\n-----END OPENSSH PRIVATE KEY-----\nauth [REDACTED jwt]\nblob [REDACTED entropy]');
  });

  it('leaves ordinary text alone', () => {
    expect(scan('Hello world. The meeting is at 10:30, see https://example.com/docs/getting-started-with-the-api-and-sdk')).toEqual([]);
    expect(scan('const veryLongFunctionNameForTesting_doesNothingAtAll = 1')).toEqual([]);
  });

  it('redacts .env lines and masks previews', () => {
    const f = scan(ENV);
    const r = redact(ENV, f);
    expect(r.split('\n')[0]).toBe('AWS_ACCESS_KEY_ID=[REDACTED aws-access-key]');
    expect(r.split('\n')[8]).toBe('DATABASE_URL=postgres://admin:[REDACTED url-password]@db.internal:5432/app');
    expect(r).toContain('PLACEHOLDER_TOKEN=changeme');
    expect(scan(r).filter((x) => x.confidence === 'high')).toEqual([]);
    expect(mask('AKIAIOSFODNN7EXAMPLE')).toBe('AKIA************MPLE');
    expect(mask('short')).toBe('*****');
    expect(entropy('aaaa')).toBe(0);
    expect(entropy('abcd')).toBe(2);
  });
});
