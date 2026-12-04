/** IPv4 and IPv6 subnet maths. IPv4 uses unsigned 32 bit numbers, IPv6 uses BigInt. */

export type Err = { error: string };

export function parseIPv4(s: string): number | Err {
  const parts = s.trim().split('.');
  if (parts.length !== 4) return { error: `${s.trim() || 'That'} is not an IPv4 address. It should be four numbers from 0 to 255 separated by dots, like 192.168.1.10.` };
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return { error: `"${p}" is not a number from 0 to 255.` };
    if (p.length > 1 && p[0] === '0') return { error: `"${p}" has a leading zero, which some tools read as octal. Write it without the zero.` };
    const v = Number(p);
    if (v > 255) return { error: `${v} is too big for an IPv4 part. Each part must be 0 to 255.` };
    n = n * 256 + v;
  }
  return n >>> 0;
}

export const v4ToString = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
export const maskFromPrefix = (p: number) => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);

export function prefixFromMask(m: number): number | null {
  const inv = ~m >>> 0;
  if ((inv & (inv + 1)) !== 0) return null; // not contiguous
  let p = 0;
  for (let i = 31; i >= 0; i--) if ((m >>> i) & 1) p++; else break;
  return p;
}

export interface V4Info {
  version: 4; address: string; prefix: number; netmask: string; wildcard: string; network: string; broadcast: string | null;
  firstHost: string; lastHost: string; usable: number; total: number; type: string; binaryMask: string; cidr: string; note?: string;
}

const V4_TYPES: [string, number, string][] = [
  ['0.0.0.0', 8, '"This network" (RFC 1122)'], ['10.0.0.0', 8, 'Private (RFC 1918)'], ['100.64.0.0', 10, 'Shared address space for carrier-grade NAT (RFC 6598)'],
  ['127.0.0.0', 8, 'Loopback'], ['169.254.0.0', 16, 'Link-local (RFC 3927)'], ['172.16.0.0', 12, 'Private (RFC 1918)'],
  ['192.0.2.0', 24, 'Documentation (RFC 5737)'], ['192.168.0.0', 16, 'Private (RFC 1918)'], ['198.18.0.0', 15, 'Benchmarking (RFC 2544)'],
  ['198.51.100.0', 24, 'Documentation (RFC 5737)'], ['203.0.113.0', 24, 'Documentation (RFC 5737)'], ['224.0.0.0', 4, 'Multicast'],
  ['255.255.255.255', 32, 'Limited broadcast'], ['240.0.0.0', 4, 'Reserved'],
];

export function v4Type(ip: number): string {
  for (const [net, p, label] of V4_TYPES) {
    const m = maskFromPrefix(p);
    if (((ip & m) >>> 0) === (parseIPv4(net) as number)) return label;
  }
  return 'Public';
}

export function calcV4(input: string): V4Info | Err {
  const s = input.trim();
  let ipStr = s, prefix = 32;
  const slash = s.split('/');
  const space = s.split(/\s+/);
  let maskGiven: string | null = null;
  if (slash.length === 2) { ipStr = slash[0]; if (/^\d{1,2}$/.test(slash[1].trim())) prefix = Number(slash[1]); else maskGiven = slash[1]; }
  else if (slash.length > 2) return { error: 'Use one slash, like 10.0.0.0/8.' };
  else if (space.length === 2) { ipStr = space[0]; maskGiven = space[1]; }
  if (maskGiven !== null) {
    const m = parseIPv4(maskGiven);
    if (typeof m !== 'number') return { error: `The mask ${maskGiven.trim()} is not valid. ${m.error}` };
    const p = prefixFromMask(m);
    if (p === null) return { error: `${maskGiven.trim()} is not a valid subnet mask: its 1 bits must all come first, like 255.255.255.0.` };
    prefix = p;
  }
  if (prefix > 32) return { error: `/${prefix} is not a valid IPv4 prefix. It must be 0 to 32.` };
  const ip = parseIPv4(ipStr);
  if (typeof ip !== 'number') return ip;
  const mask = maskFromPrefix(prefix);
  const net = (ip & mask) >>> 0;
  const bc = (net | ~mask) >>> 0;
  const total = 2 ** (32 - prefix);
  let first = net, last = bc, usable = Math.max(0, total - 2), broadcast: string | null = v4ToString(bc), note: string | undefined;
  if (prefix === 32) { usable = 1; broadcast = null; note = 'A /32 is a single host address.'; }
  else if (prefix === 31) { usable = 2; broadcast = null; note = 'A /31 is a point-to-point link: both addresses are usable and there is no broadcast (RFC 3021).'; }
  else { first = net + 1; last = bc - 1; }
  const bin = Array.from({ length: 4 }, (_, i) => ((mask >>> (24 - i * 8)) & 255).toString(2).padStart(8, '0')).join('.');
  return {
    version: 4, address: v4ToString(ip), prefix, netmask: v4ToString(mask), wildcard: v4ToString(~mask >>> 0), network: v4ToString(net),
    broadcast, firstHost: v4ToString(first), lastHost: v4ToString(last), usable, total, type: v4Type(ip), binaryMask: bin, cidr: `${v4ToString(net)}/${prefix}`, note,
  };
}

// IPv6 --------------------------------------------------------------------------------------------

export function parseIPv6(s: string): bigint | Err {
  let t = s.trim().replace(/^\[|\]$/g, '');
  t = t.replace(/%.*$/, '');
  const bad = { error: `${s.trim() || 'That'} is not a valid IPv6 address. It should look like 2001:db8::1.` };
  if (!/^[0-9a-fA-F:.]+$/.test(t) || (t.match(/::/g) || []).length > 1 || /:::/.test(t)) return bad;
  let tail: number[] = [];
  const v4 = t.match(/(^|:)(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const n = parseIPv4(v4[2]);
    if (typeof n !== 'number') return bad;
    tail = [n >>> 16, n & 0xffff];
    t = t.slice(0, t.length - v4[2].length) + (t.endsWith('::' + v4[2]) ? '' : '');
    if (t.endsWith(':') && !t.endsWith('::')) t = t.slice(0, -1);
  }
  const [head, rest] = t.includes('::') ? t.split('::') : [t, null];
  const hs = head ? head.split(':') : [];
  const rs = rest ? rest.split(':') : [];
  if ([...hs, ...rs].some((g) => !/^[0-9a-fA-F]{1,4}$/.test(g))) return bad;
  const groups = [...hs, ...rs].map((g) => parseInt(g, 16));
  const needed = 8 - tail.length;
  let all: number[];
  if (rest === null) { if (groups.length !== needed) return bad; all = [...groups, ...tail]; }
  else {
    const fill = needed - groups.length;
    if (fill < 1) return bad;
    all = [...hs.map((g) => parseInt(g, 16)), ...new Array(fill).fill(0), ...rs.map((g) => parseInt(g, 16)), ...tail];
  }
  return all.reduce((acc, g) => (acc << 16n) | BigInt(g), 0n);
}

const groupsOf = (n: bigint) => Array.from({ length: 8 }, (_, i) => Number((n >> BigInt((7 - i) * 16)) & 0xffffn));
export const v6Expanded = (n: bigint) => groupsOf(n).map((g) => g.toString(16).padStart(4, '0')).join(':');

/** RFC 5952 text form: lowercase, no leading zeros, longest run (2 or more) of zero groups as ::. */
export function v6Compressed(n: bigint): string {
  const g = groupsOf(n);
  let best = -1, bestLen = 0;
  for (let i = 0; i < 8;) {
    if (g[i] !== 0) { i++; continue; }
    let j = i; while (j < 8 && g[j] === 0) j++;
    if (j - i > bestLen && j - i >= 2) { best = i; bestLen = j - i; }
    i = j;
  }
  const hex = g.map((x) => x.toString(16));
  if (best < 0) return hex.join(':');
  return `${hex.slice(0, best).join(':')}::${hex.slice(best + bestLen).join(':')}`;
}

const V6_TYPES: [string, number, string][] = [
  ['::', 128, 'Unspecified'], ['::1', 128, 'Loopback'], ['::ffff:0:0', 96, 'IPv4-mapped'], ['64:ff9b::', 96, 'NAT64 (RFC 6052)'],
  ['2001:db8::', 32, 'Documentation (RFC 3849)'], ['2002::', 16, '6to4'], ['fc00::', 7, 'Unique local (RFC 4193)'],
  ['fe80::', 10, 'Link-local'], ['ff00::', 8, 'Multicast'], ['2000::', 3, 'Global unicast'],
];
const ALL6 = (1n << 128n) - 1n;
const mask6 = (p: number) => (p === 0 ? 0n : (ALL6 << BigInt(128 - p)) & ALL6);

export function v6Type(ip: bigint): string {
  for (const [net, p, label] of V6_TYPES) if ((ip & mask6(p)) === parseIPv6(net)) return label;
  return 'Reserved or unassigned';
}

export interface V6Info { version: 6; address: string; expanded: string; prefix: number; network: string; first: string; last: string; total: string; type: string; cidr: string }

export function calcV6(input: string): V6Info | Err {
  const [a, p, extra] = input.trim().split('/');
  if (extra !== undefined) return { error: 'Use one slash, like 2001:db8::/32.' };
  const prefix = p === undefined ? 128 : /^\d{1,3}$/.test(p.trim()) ? Number(p) : NaN;
  if (!(prefix >= 0 && prefix <= 128)) return { error: `/${p} is not a valid IPv6 prefix. It must be 0 to 128.` };
  const ip = parseIPv6(a);
  if (typeof ip !== 'bigint') return ip;
  const m = mask6(prefix);
  const net = ip & m;
  const last = net | (~m & ALL6);
  return {
    version: 6, address: v6Compressed(ip), expanded: v6Expanded(ip), prefix, network: v6Compressed(net), first: v6Compressed(net), last: v6Compressed(last),
    total: (1n << BigInt(128 - prefix)).toString(), type: v6Type(ip), cidr: `${v6Compressed(net)}/${prefix}`,
  };
}

export function calc(input: string): V4Info | V6Info | Err | null {
  const s = input.trim();
  if (!s) return null;
  return s.includes(':') ? calcV6(s) : calcV4(s);
}

/** 340282366920938463463374607431768211456 -> 340,282,366,920,938,463,463,374,607,431,768,211,456 */
export const groupDigits = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
