/** Decode (never verify) a JSON Web Token. */
import { formatIn, isoUtc, relative } from '../timestamp-converter/logic';

export class JwtError extends Error {}

export function b64urlDecode(part: string): Uint8Array {
  if (!/^[A-Za-z0-9_\-+/]*=*$/.test(part)) throw new JwtError('bad characters');
  let s = part.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (s.length % 4 === 1) throw new JwtError('bad length');
  s += '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeJson(part: string, which: string): Record<string, unknown> {
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(b64urlDecode(part)); } catch {
    throw new JwtError(`The ${which} is not valid base64url. Check that the token was copied in full.`);
  }
  let v: unknown;
  try { v = JSON.parse(text); } catch { throw new JwtError(`The ${which} decodes, but it is not JSON. This may not be a JWT.`); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new JwtError(`The ${which} must be a JSON object.`);
  return v as Record<string, unknown>;
}

export const CLAIM_NAMES: Record<string, string> = {
  iss: 'Issuer', sub: 'Subject', aud: 'Audience', exp: 'Expires', nbf: 'Not before', iat: 'Issued at', jti: 'Token ID',
  alg: 'Algorithm', typ: 'Type', kid: 'Key ID', cty: 'Content type', azp: 'Authorized party', scope: 'Scope', sid: 'Session ID',
  nonce: 'Nonce', auth_time: 'Authenticated at', name: 'Name', email: 'Email', email_verified: 'Email verified',
};

const TIME_CLAIMS = new Set(['exp', 'nbf', 'iat', 'auth_time', 'updated_at']);

export interface Claim { key: string; label: string; value: string; date?: { local: string; utc: string; relative: string } }
export type Status = { kind: 'valid' | 'expired' | 'notyet' | 'noexp'; text: string };

export interface Decoded {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  claims: Claim[];
  status: Status;
}

export function decodeJwt(raw: string, now: number, timeZone?: string): Decoded {
  const token = raw.trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '');
  if (!token) throw new JwtError('Paste a JWT. It looks like three base64url parts joined by dots: header.payload.signature.');
  const parts = token.split('.');
  if (parts.length === 5) throw new JwtError('This looks like an encrypted token (JWE, five parts). Its payload cannot be read without the key.');
  if (parts.length !== 3) throw new JwtError(`A JWT has three parts separated by dots (header.payload.signature). This has ${parts.length}.`);
  const header = decodeJson(parts[0], 'header');
  const payload = decodeJson(parts[1], 'payload');
  const claims: Claim[] = Object.entries(payload).map(([key, v]) => {
    const c: Claim = { key, label: CLAIM_NAMES[key] || '', value: typeof v === 'string' ? v : JSON.stringify(v) };
    if (TIME_CLAIMS.has(key) && typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 8.64e12) {
      const ms = v * 1000;
      c.date = { local: formatIn(ms, timeZone), utc: isoUtc(ms), relative: relative(ms, now) };
    }
    return c;
  });
  const exp = typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  const nbf = typeof payload.nbf === 'number' ? payload.nbf * 1000 : null;
  let status: Status;
  if (exp !== null && exp <= now) status = { kind: 'expired', text: `Expired ${relative(exp, now)}` };
  else if (nbf !== null && nbf > now) status = { kind: 'notyet', text: `Not valid yet: starts ${relative(nbf, now)}` };
  else if (exp !== null) status = { kind: 'valid', text: `Not expired: expires ${relative(exp, now)}` };
  else status = { kind: 'noexp', text: 'No expiry (exp) claim, so it never expires by itself' };
  return { header, payload, signature: parts[2], claims, status };
}
