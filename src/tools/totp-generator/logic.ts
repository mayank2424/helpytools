/** TOTP (RFC 6238) on top of HOTP (RFC 4226), with WebCrypto HMAC. */

export type Algo = 'SHA-1' | 'SHA-256' | 'SHA-512';
export interface TotpConfig { secret: Uint8Array; algo: Algo; digits: 6 | 7 | 8; period: number; issuer?: string; account?: string }

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Decode(input: string): Uint8Array {
  const s = input.toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
  if (!s) throw new Error('Enter the secret key.');
  const bad = [...s].find((c) => !B32.includes(c));
  if (bad !== undefined) throw new Error(`The secret has "${bad}", which is not a base32 character. Secrets use the letters A to Z and the digits 2 to 7.`);
  const out: number[] = [];
  let bits = 0, val = 0;
  for (const c of s) {
    val = (val << 5) | B32.indexOf(c); bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  if (out.length < 1) throw new Error('The secret is too short.');
  return new Uint8Array(out);
}

export function base32Encode(bytes: Uint8Array): string {
  let out = '', bits = 0, val = 0;
  for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}

export async function hotp(key: Uint8Array, counter: number, digits = 6, algo: Algo = 'SHA-1'): Promise<string> {
  const msg = new Uint8Array(8);
  const v = new DataView(msg.buffer);
  v.setUint32(0, Math.floor(counter / 2 ** 32), false); v.setUint32(4, counter >>> 0, false);
  const k = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: algo }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg));
  const off = mac[mac.length - 1] & 15;
  const bin = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}

export const counterAt = (unixSeconds: number, period: number) => Math.floor(unixSeconds / period);
export const secondsLeft = (unixSeconds: number, period: number) => period - (Math.floor(unixSeconds) % period);

export function totp(c: Pick<TotpConfig, 'secret' | 'algo' | 'digits' | 'period'>, unixSeconds: number): Promise<string> {
  return hotp(c.secret, counterAt(unixSeconds, c.period), c.digits, c.algo);
}

const ALGOS: Record<string, Algo> = { SHA1: 'SHA-1', 'SHA-1': 'SHA-1', SHA256: 'SHA-256', 'SHA-256': 'SHA-256', SHA512: 'SHA-512', 'SHA-512': 'SHA-512' };

/** Parse an otpauth://totp/... link (Key Uri Format). Returns the settings it carries. */
export function parseOtpauth(uri: string): Omit<TotpConfig, 'digits' | 'period' | 'algo'> & { digits?: 6 | 7 | 8; period?: number; algo?: Algo } {
  let u: URL;
  try { u = new URL(uri.trim()); } catch { throw new Error('This otpauth link is not a valid URL.'); }
  if (u.protocol !== 'otpauth:') throw new Error('Links must start with otpauth://.');
  const type = (u.host || u.pathname.replace(/^\/\//, '').split('/')[0]).toLowerCase();
  if (type === 'hotp') throw new Error('This is a counter based (HOTP) link. This tool makes time based (TOTP) codes only.');
  if (type !== 'totp') throw new Error('The link must be otpauth://totp/...');
  const p = u.searchParams;
  const secret = p.get('secret');
  if (!secret) throw new Error('The otpauth link has no secret= parameter.');
  const label = decodeURIComponent(u.pathname.replace(/^\/+/, '').replace(/^totp\//i, ''));
  const [labelIssuer, account] = label.includes(':') ? [label.slice(0, label.indexOf(':')), label.slice(label.indexOf(':') + 1)] : [undefined, label];
  const out: ReturnType<typeof parseOtpauth> = { secret: base32Decode(secret), issuer: p.get('issuer') || labelIssuer || undefined, account: account?.trim() || undefined };
  const a = p.get('algorithm');
  if (a) { const al = ALGOS[a.toUpperCase()]; if (!al) throw new Error(`Unknown algorithm "${a}". Use SHA1, SHA256 or SHA512.`); out.algo = al; }
  const d = p.get('digits');
  if (d) { const n = Number(d); if (n !== 6 && n !== 7 && n !== 8) throw new Error('Digits must be 6, 7 or 8.'); out.digits = n; }
  const per = p.get('period');
  if (per) { const n = Number(per); if (!Number.isInteger(n) || n < 1 || n > 3600) throw new Error('The period must be a whole number of seconds.'); out.period = n; }
  return out;
}
