/** UUID v4 and v7 (RFC 9562) and ULID, with an injectable random source and clock for tests. */

export type Rand = (n: number) => Uint8Array;
export const cryptoRand: Rand = (n) => crypto.getRandomValues(new Uint8Array(n));

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const formatUuid = (b: Uint8Array) => { const s = hex(b); return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`; };

export function uuidV4(rand: Rand = cryptoRand): string {
  const b = rand(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return formatUuid(b);
}

/**
 * UUID v7 generator. Bytes 0 to 5 hold the Unix time in ms. The 74 bits after the version and variant are random;
 * within the same millisecond the previous value is incremented by one so a bulk list stays in sorted order.
 */
export function v7Generator(rand: Rand = cryptoRand, now: () => number = Date.now) {
  let lastTs = -1;
  let lastRand = 0n;
  const MAX = (1n << 74n) - 1n;
  return (): string => {
    let ts = now();
    let r: bigint;
    if (ts <= lastTs) {
      ts = lastTs;
      r = lastRand + 1n;
      if (r > MAX) { ts = lastTs + 1; r = BigInt('0x' + hex(rand(10))) & (MAX >> 1n); }
    } else {
      r = BigInt('0x' + hex(rand(10))) & (MAX >> 1n); // top bit clear leaves room to count up
    }
    lastTs = ts; lastRand = r;
    const b = new Uint8Array(16);
    let t = BigInt(ts);
    for (let i = 5; i >= 0; i--) { b[i] = Number(t & 0xffn); t >>= 8n; }
    const randA = Number(r >> 62n) & 0xfff;
    let randB = r & ((1n << 62n) - 1n);
    b[6] = 0x70 | (randA >> 8);
    b[7] = randA & 0xff;
    for (let i = 15; i >= 9; i--) { b[i] = Number(randB & 0xffn); randB >>= 8n; }
    b[8] = 0x80 | Number(randB & 0x3fn);
    return formatUuid(b);
  };
}

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** ULID: 48 bit ms time (10 chars) plus 80 random bits (16 chars), Crockford base32, monotonic within a millisecond. */
export function ulidGenerator(rand: Rand = cryptoRand, now: () => number = Date.now) {
  let lastTs = -1;
  let lastRand = 0n;
  const MAX = (1n << 80n) - 1n;
  return (): string => {
    let ts = now();
    let r: bigint;
    if (ts <= lastTs) { ts = lastTs; r = lastRand + 1n; if (r > MAX) { ts++; r = BigInt('0x' + hex(rand(10))) >> 1n; } }
    else r = BigInt('0x' + hex(rand(10))) >> 1n;
    lastTs = ts; lastRand = r;
    let t = BigInt(ts);
    let time = '';
    for (let i = 0; i < 10; i++) { time = CROCKFORD[Number(t & 31n)] + time; t >>= 5n; }
    let rs = '';
    let x = r;
    for (let i = 0; i < 16; i++) { rs = CROCKFORD[Number(x & 31n)] + rs; x >>= 5n; }
    return time + rs;
  };
}

export interface Inspect { kind: string; version?: number; variant?: string; time?: Date; note?: string }

/** Read back what a UUID or ULID contains. */
export function inspect(id: string): Inspect | { error: string } {
  const s = id.trim().replace(/^\{|\}$/g, '').replace(/^urn:uuid:/i, '');
  if (/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(s)) {
    const up = s.toUpperCase();
    if (CROCKFORD.indexOf(up[0]) > 7) return { error: 'This ULID is out of range: the first character must be 0 to 7.' };
    let t = 0n;
    for (const c of up.slice(0, 10)) t = t * 32n + BigInt(CROCKFORD.indexOf(c));
    return { kind: 'ULID', time: new Date(Number(t)) };
  }
  const plain = s.replace(/-/g, '');
  if (!/^[0-9a-f]{32}$/i.test(plain) || (s.includes('-') && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s))) {
    return { error: 'That is not a UUID or ULID. A UUID has 32 hex digits, usually as 8-4-4-4-12; a ULID has 26 characters.' };
  }
  const p = plain.toLowerCase();
  if (/^0+$/.test(p)) return { kind: 'Nil UUID', note: 'All bits are zero.' };
  if (/^f+$/.test(p)) return { kind: 'Max UUID', note: 'All bits are one.' };
  const version = parseInt(p[12], 16);
  const v = parseInt(p[16], 16);
  const variant = v < 8 ? 'NCS (reserved)' : v < 12 ? 'RFC 9562' : v < 14 ? 'Microsoft (reserved)' : 'Future (reserved)';
  const out: Inspect = { kind: `UUID version ${version}`, version, variant };
  if (version === 7) out.time = new Date(parseInt(p.slice(0, 12), 16));
  if (version === 1 || version === 6) {
    const t = version === 1 ? BigInt('0x' + p.slice(13, 16) + p.slice(8, 12) + p.slice(0, 8)) : BigInt('0x' + p.slice(0, 12) + p.slice(13, 16));
    out.time = new Date(Number((t - 122192928000000000n) / 10000n));
  }
  if (version === 4) out.note = '122 random bits, no timestamp.';
  return out;
}
