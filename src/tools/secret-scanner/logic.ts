/** Find likely secrets in text by well-known formats, plus high-entropy strings, and redact them. */

export type Confidence = 'high' | 'medium' | 'low';
export interface Rule { id: string; name: string; re: RegExp; group?: number; confidence: Confidence; note?: string }

/** Order matters: earlier rules win when matches overlap. Every regex is global. */
export const RULES: Rule[] = [
  { id: 'private-key', name: 'Private key block', re: /-----BEGIN ((?:RSA |EC |DSA |OPENSSH |ENCRYPTED |PGP )?PRIVATE KEY(?: BLOCK)?)-----[\s\S]*?-----END \1-----/g, confidence: 'high' },
  { id: 'aws-access-key', name: 'AWS access key ID', re: /\b((?:AKIA|ASIA|ABIA|ACCA)[A-Z0-9]{16})\b/g, group: 1, confidence: 'high' },
  { id: 'aws-secret', name: 'AWS secret access key', re: /aws_?secret_?access_?key["']?\s*[:=]\s*["']?([A-Za-z0-9/+=]{40})(?![A-Za-z0-9/+=])/gi, group: 1, confidence: 'high' },
  { id: 'github-token', name: 'GitHub token', re: /\b(gh[pousr]_[A-Za-z0-9]{36,255})\b/g, group: 1, confidence: 'high' },
  { id: 'github-pat', name: 'GitHub fine-grained token', re: /\b(github_pat_[A-Za-z0-9_]{50,255})\b/g, group: 1, confidence: 'high' },
  { id: 'gitlab-token', name: 'GitLab token', re: /\b(glpat-[A-Za-z0-9_-]{20,})\b/g, group: 1, confidence: 'high' },
  { id: 'anthropic', name: 'Anthropic API key', re: /\b(sk-ant-[A-Za-z0-9_-]{20,})/g, group: 1, confidence: 'high' },
  { id: 'openai', name: 'OpenAI API key', re: /\b(sk-(?!ant-)(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,})/g, group: 1, confidence: 'high' },
  { id: 'stripe-secret', name: 'Stripe secret or restricted key', re: /\b((?:sk|rk)_(?:live|test)_[A-Za-z0-9]{10,247})\b/g, group: 1, confidence: 'high' },
  { id: 'stripe-webhook', name: 'Stripe webhook signing secret', re: /\b(whsec_[A-Za-z0-9+/=]{24,})/g, group: 1, confidence: 'high' },
  { id: 'stripe-publishable', name: 'Stripe publishable key', re: /\b(pk_(?:live|test)_[A-Za-z0-9]{10,247})\b/g, group: 1, confidence: 'low', note: 'Publishable keys are meant to be public in web pages; listed so you know it is there.' },
  { id: 'slack-token', name: 'Slack token', re: /\b(xox[abposr]-[A-Za-z0-9-]{10,})/g, group: 1, confidence: 'high' },
  { id: 'slack-webhook', name: 'Slack webhook URL', re: /(https:\/\/hooks\.slack\.com\/(?:services|workflows)\/[A-Za-z0-9/_-]{20,})/g, group: 1, confidence: 'high' },
  { id: 'google-api', name: 'Google API key', re: /\b(AIza[0-9A-Za-z_-]{35})(?![0-9A-Za-z_-])/g, group: 1, confidence: 'high' },
  { id: 'google-oauth-secret', name: 'Google OAuth client secret', re: /\b(GOCSPX-[A-Za-z0-9_-]{28})/g, group: 1, confidence: 'high' },
  { id: 'sendgrid', name: 'SendGrid API key', re: /\b(SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43})/g, group: 1, confidence: 'high' },
  { id: 'npm', name: 'npm access token', re: /\b(npm_[A-Za-z0-9]{36})\b/g, group: 1, confidence: 'high' },
  { id: 'huggingface', name: 'Hugging Face token', re: /\b(hf_[A-Za-z0-9]{30,})\b/g, group: 1, confidence: 'high' },
  { id: 'jwt', name: 'JSON Web Token', re: /\b(eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})/g, group: 1, confidence: 'medium', note: 'A JWT may be a live session or API token.' },
  { id: 'url-password', name: 'Password in a URL', re: /\b[a-z][a-z0-9+.-]{1,20}:\/\/[^\s:/@'"]+:([^\s:/@'"]{3,})@[^\s'"]+/gi, group: 1, confidence: 'high' },
  { id: 'assignment', name: 'Value assigned to a secret-sounding name', re: /\b[A-Za-z0-9_.-]*(?:password|passwd|pwd|secret|token|api[_-]?key|apikey|access[_-]?key|private[_-]?key|client[_-]?secret|auth)[A-Za-z0-9_.-]*["']?\s*[:=]\s*["']?([^\s"'`,;#]{8,})/gi, group: 1, confidence: 'medium' },
];

const PLACEHOLDER = /^(?:x+|\*+|\.+|changeme|change_me|password|secret|token|example|placeholder|redacted|null|none|undefined|true|false|your[_-].*|<.*>|\$\{.*\}|\{\{.*\}\}|%.*%|\$[A-Z_]+|process\.env\..*|os\.environ.*)$/i;

/** Shannon entropy in bits per character. */
export function entropy(s: string): number {
  const counts = new Map<string, number>();
  for (const c of s) counts.set(c, (counts.get(c) || 0) + 1);
  let e = 0;
  for (const n of counts.values()) { const p = n / s.length; e -= p * Math.log2(p); }
  return e;
}

export interface Finding { rule: string; name: string; start: number; end: number; value: string; line: number; confidence: Confidence; note?: string }

/** Show only the first 4 and last 4 characters. Short values are fully masked. */
export function mask(v: string): string {
  const flat = v.replace(/\s+/g, ' ');
  if (flat.length <= 12) return '*'.repeat(Math.max(flat.length, 4));
  return `${flat.slice(0, 4)}${'*'.repeat(Math.min(flat.length - 8, 24))}${flat.slice(-4)}`;
}

function lineAt(starts: number[], pos: number): number {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= pos) lo = mid; else hi = mid - 1; }
  return lo + 1;
}

export function scan(text: string): Finding[] {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  const found: Finding[] = [];
  const overlaps = (s: number, e: number) => found.some((f) => s < f.end && e > f.start);
  for (const r of RULES) {
    r.re.lastIndex = 0;
    for (const m of text.matchAll(r.re)) {
      const value = r.group ? m[r.group] : m[0];
      if (value === undefined) continue;
      const start = m.index! + (r.id === 'url-password' ? m[0].indexOf(':', m[0].indexOf('://') + 3) + 1 : r.group ? m[0].lastIndexOf(value) : 0);
      const end = start + value.length;
      if (overlaps(start, end)) continue;
      if (r.id === 'assignment' && (PLACEHOLDER.test(value) || entropy(value) < 2.5)) continue;
      if (r.id === 'url-password' && PLACEHOLDER.test(value)) continue;
      found.push({ rule: r.id, name: r.name, start, end, value, line: lineAt(starts, start), confidence: r.confidence, note: r.note });
    }
  }
  // High-entropy strings: long runs of base64 or hex characters that look random.
  for (const m of text.matchAll(/[A-Za-z0-9+/_=-]{32,}/g)) {
    const v = m[0].replace(/=+$/, '');
    const start = m.index!, end = start + v.length;
    if (overlaps(start, end)) continue;
    const hex = /^[0-9a-fA-F]+$/.test(v);
    const mixed = /[a-z]/.test(v) && /[A-Z]/.test(v) && /[0-9]/.test(v);
    if (/^[a-z_-]+$/i.test(v)) continue; // words joined by dashes or underscores
    const e = entropy(v);
    if ((hex && e >= 3.5 && v.length >= 32) || (mixed && e >= 4.5)) {
      found.push({ rule: 'entropy', name: hex ? 'Random-looking hex string' : 'Random-looking string', start, end, value: v, line: lineAt(starts, start), confidence: 'low',
        note: hex ? 'Could be a key, or just a hash or ID (git commits and checksums look the same).' : 'Long, random-looking text is often a key or token.' });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

/** Replace every finding with [REDACTED <rule>]. Private key blocks keep their BEGIN and END lines. */
export function redact(text: string, findings: Finding[]): string {
  let out = '', at = 0;
  for (const f of [...findings].sort((a, b) => a.start - b.start)) {
    if (f.start < at) continue;
    out += text.slice(at, f.start);
    if (f.rule === 'private-key') {
      const lines = f.value.split('\n');
      out += `${lines[0]}\n[REDACTED private key]\n${lines[lines.length - 1]}`;
    } else out += `[REDACTED ${f.rule}]`;
    at = f.end;
  }
  return out + text.slice(at);
}
