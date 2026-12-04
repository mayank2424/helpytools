/** Parse an expected checksum in the many shapes people paste, and work out which algorithm it is. */
import { ALGOS, type Algo } from '../hash-generator/algos';

export interface Expected { algo: Algo; hex: string; from: 'hex' | 'base64' }
export type ParseResult = Expected | { error: string } | null;

const BY_HEX = new Map(ALGOS.map((a) => [a.hexLen, a.id] as const));
const BY_BYTES = new Map(ALGOS.map((a) => [a.hexLen / 2, a.id] as const));
const NAMES: Record<string, Algo> = { md5: 'md5', sha1: 'sha1', 'sha-1': 'sha1', sha256: 'sha256', 'sha-256': 'sha256', sha384: 'sha384', 'sha-384': 'sha384', sha512: 'sha512', 'sha-512': 'sha512', crc32: 'crc32' };

export const algoForHexLength = (n: number): Algo | undefined => BY_HEX.get(n);

const lengthsList = () => ALGOS.map((a) => `${a.label} (${a.hexLen})`).join(', ');

function base64ToHex(s: string): string | null {
  let b = s.replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b)) return null;
  b = b.replace(/=+$/, '');
  if (b.length % 4 === 1) return null;
  b += '='.repeat((4 - (b.length % 4)) % 4);
  try {
    const bin = atob(b);
    let hex = '';
    for (let i = 0; i < bin.length; i++) hex += bin.charCodeAt(i).toString(16).padStart(2, '0');
    return hex;
  } catch { return null; }
}

/** Interpret one hash token, optionally with a known algorithm. */
export function parseToken(token: string, forced?: Algo): ParseResult {
  const t = token.trim();
  if (!t) return null;
  if (/^[0-9a-f]+$/i.test(t)) {
    const algo = BY_HEX.get(t.length);
    if (forced) {
      const want = ALGOS.find((a) => a.id === forced)!;
      if (t.length !== want.hexLen) return { error: `A ${want.label} hash has ${want.hexLen} hex characters, but this one has ${t.length}. Check that you copied all of it, or pick another algorithm.` };
      return { algo: forced, hex: t.toLowerCase(), from: 'hex' };
    }
    if (algo) return { algo, hex: t.toLowerCase(), from: 'hex' };
    if (!/[A-Za-z]/.test(t) || t.length % 4 !== 0) return { error: `A hash with ${t.length} hex characters does not match any supported algorithm: ${lengthsList()}. Check that you copied all of it.` };
  }
  const hex = base64ToHex(t);
  if (hex) {
    const algo = forced || BY_BYTES.get(hex.length / 2);
    const want = algo && ALGOS.find((a) => a.id === algo)!;
    if (algo && want && hex.length === want.hexLen) return { algo, hex, from: 'base64' };
    if (forced) return { error: `This base64 value decodes to ${hex.length / 2} bytes, but a ${ALGOS.find((a) => a.id === forced)!.label} hash is ${ALGOS.find((a) => a.id === forced)!.hexLen / 2} bytes.` };
    return { error: `This base64 value decodes to ${hex.length / 2} bytes, which does not match any supported hash length.` };
  }
  return { error: 'That does not look like a hash. Paste the hex or base64 checksum published with the file.' };
}

/**
 * Accepts: a bare hex or base64 hash, "sha256:abc", SRI "sha384-BASE64", GNU "hash  file" lines,
 * BSD "SHA256 (file) = hash" lines, and hashes split by spaces or colons. With several lines, picks the line
 * that names the file.
 */
export function parseExpected(input: string, forced?: Algo, fileName?: string): ParseResult {
  const lines = input.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (!lines.length) return null;
  type Cand = { token: string; name?: string; algo?: Algo };
  const cands: Cand[] = lines.map((line): Cand => {
    let m = line.match(/^(MD5|SHA-?1|SHA-?256|SHA-?384|SHA-?512)\s*\((.+)\)\s*=\s*([0-9a-fA-F]+)$/i);
    if (m) return { token: m[3], name: m[2], algo: NAMES[m[1].toLowerCase()] };
    m = line.match(/^(sha256|sha384|sha512)-([A-Za-z0-9+/]+={0,2})$/);
    if (m) return { token: m[2], algo: NAMES[m[1]] };
    m = line.match(/^(md5|sha-?1|sha-?256|sha-?384|sha-?512|crc32)\s*:\s*(\S+)$/i);
    if (m) return { token: m[2], algo: NAMES[m[1].toLowerCase()] };
    const parts = line.split(/\s+/);
    if (parts.length > 1 && parts.every((p) => /^[0-9a-f]{2}(:[0-9a-f]{2})*$/i.test(p))) return { token: parts.join('').replace(/:/g, '') };
    if (/^[0-9a-f]{2}(:[0-9a-f]{2})+$/i.test(line)) return { token: line.replace(/:/g, '') };
    if (parts.length > 1) return { token: parts[0], name: parts.slice(1).join(' ').replace(/^\*/, '') };
    return { token: line };
  });
  let pick = cands[0];
  if (cands.length > 1) {
    const base = fileName?.split(/[\\/]/).pop();
    const hit = base ? cands.find((c) => c.name && c.name.split(/[\\/]/).pop() === base) : undefined;
    if (hit) pick = hit;
    else if (base) return { error: `The pasted list has ${cands.length} lines but none names ${base}. Paste just the hash for this file.` };
  }
  if (forced && pick.algo && forced !== pick.algo) return { error: `The pasted checksum is labelled ${ALGOS.find((a) => a.id === pick.algo)!.label}, but ${ALGOS.find((a) => a.id === forced)!.label} is selected.` };
  return parseToken(pick.token, forced || pick.algo);
}

export const sameHash = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Index of the first differing character, or -1. */
export function firstDiff(a: string, b: string): number {
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i]?.toLowerCase() !== b[i]?.toLowerCase()) return i;
  return -1;
}
