/**
 * Property lists: binary (bplist00) and XML readers, an XML writer, and JSON conversion. No DOM, no packages.
 * Values: dict = Map, array = Array, integer = bigint, real = number, string, boolean, Date, data = Uint8Array, UID = PUid.
 */

export class PUid { constructor(public readonly value: number) {} }
export type PValue = string | number | bigint | boolean | Date | Uint8Array | PUid | PValue[] | PDict;
export type PDict = Map<string, PValue>;

export class PlistError extends Error { constructor(msg: string) { super(msg); this.name = 'PlistError'; } }

/** CFAbsoluteTime counts seconds from 1 Jan 2001 00:00:00 GMT. */
export const APPLE_EPOCH_MS = Date.UTC(2001, 0, 1);

const MAX_DEPTH = 512;

/* ---------- Binary ---------- */

export function isBinaryPlist(b: Uint8Array): boolean {
  return b.length >= 8 && String.fromCharCode(...b.subarray(0, 8)) === 'bplist00';
}

export function parseBinary(bytes: Uint8Array): PValue {
  if (bytes.length < 8 + 32 + 1) throw new PlistError('This binary property list is too short to be complete.');
  const head = String.fromCharCode(...bytes.subarray(0, 8));
  if (!head.startsWith('bplist')) throw new PlistError('This is not a binary property list: it does not start with "bplist".');
  if (head !== 'bplist00') throw new PlistError(`This is a ${head} file. Only the common bplist00 format is supported.`);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const t = bytes.length - 32;
  const offsetSize = bytes[t + 6], refSize = bytes[t + 7];
  const numObjects = readUInt(dv, t + 8, 8), topObject = readUInt(dv, t + 16, 8), tableOffset = readUInt(dv, t + 24, 8);
  if (![1, 2, 4, 8].includes(offsetSize) || ![1, 2, 4, 8].includes(refSize)) throw new PlistError('The trailer of this binary property list is damaged.');
  if (numObjects < 1 || topObject >= numObjects || tableOffset < 8 || tableOffset + numObjects * offsetSize > t) throw new PlistError('The offset table of this binary property list is damaged or truncated.');
  const offsets: number[] = new Array(numObjects);
  for (let i = 0; i < numObjects; i++) {
    const o = readUInt(dv, tableOffset + i * offsetSize, offsetSize);
    if (o < 8 || o >= tableOffset) throw new PlistError(`Object ${i} points outside the file.`);
    offsets[i] = o;
  }
  const stack = new Set<number>();
  const need = (pos: number, n: number) => { if (pos + n > tableOffset) throw new PlistError('An object runs past the end of the data. The file is damaged.'); };
  const lengthAt = (pos: number, low: number): [number, number] => {
    if (low !== 0xf) return [low, pos];
    need(pos, 1);
    const m = bytes[pos];
    if (m >> 4 !== 0x1) throw new PlistError('A length marker is damaged.');
    const n = 1 << (m & 0xf);
    need(pos + 1, n);
    const v = Number(readInt(dv, pos + 1, n));
    if (v < 0 || v > bytes.length * 2) throw new PlistError('A length in this file is out of range.');
    return [v, pos + 1 + n];
  };
  const ref = (pos: number) => readUInt(dv, pos, refSize);

  const obj = (idx: number, depth: number): PValue => {
    if (idx >= numObjects) throw new PlistError(`A reference points to object ${idx}, but there are only ${numObjects}.`);
    if (depth > MAX_DEPTH) throw new PlistError('This property list is nested too deeply.');
    if (stack.has(idx)) throw new PlistError('This property list refers to itself in a loop.');
    let pos = offsets[idx];
    need(pos, 1);
    const marker = bytes[pos++];
    const hi = marker >> 4, lo = marker & 0xf;
    switch (hi) {
      case 0x0:
        if (marker === 0x08) return false;
        if (marker === 0x09) return true;
        if (marker === 0x00 || marker === 0x0f) throw new PlistError('This file uses a null or fill value, which XML property lists cannot hold.');
        break;
      case 0x1: {
        const n = 1 << lo;
        if (n > 16) break;
        need(pos, n);
        if (n === 16) return readInt(dv, pos + 8, 8, true);
        return readInt(dv, pos, n);
      }
      case 0x2: {
        const n = 1 << lo;
        need(pos, n);
        if (n === 4) return dv.getFloat32(pos);
        if (n === 8) return dv.getFloat64(pos);
        break;
      }
      case 0x3:
        if (marker === 0x33) { need(pos, 8); return new Date(APPLE_EPOCH_MS + dv.getFloat64(pos) * 1000); }
        break;
      case 0x4: {
        const [len, p] = lengthAt(pos, lo); need(p, len);
        return bytes.slice(p, p + len);
      }
      case 0x5: {
        const [len, p] = lengthAt(pos, lo); need(p, len);
        let s = '';
        for (let i = 0; i < len; i++) s += String.fromCharCode(bytes[p + i]);
        return s;
      }
      case 0x6: {
        const [len, p] = lengthAt(pos, lo); need(p, len * 2);
        let s = '';
        for (let i = 0; i < len; i++) s += String.fromCharCode(dv.getUint16(p + i * 2));
        return s;
      }
      case 0x8: { need(pos, lo + 1); return new PUid(Number(readInt(dv, pos, lo + 1))); }
      case 0xa: case 0xc: case 0xb: {
        const [len, p] = lengthAt(pos, lo); need(p, len * refSize);
        stack.add(idx);
        const arr: PValue[] = [];
        for (let i = 0; i < len; i++) arr.push(obj(ref(p + i * refSize), depth + 1));
        stack.delete(idx);
        return arr;
      }
      case 0xd: {
        const [len, p] = lengthAt(pos, lo); need(p, len * refSize * 2);
        stack.add(idx);
        const map: PDict = new Map();
        for (let i = 0; i < len; i++) {
          const k = obj(ref(p + i * refSize), depth + 1);
          if (typeof k !== 'string') throw new PlistError('A dictionary key is not text. The file is damaged.');
          map.set(k, obj(ref(p + (len + i) * refSize), depth + 1));
        }
        stack.delete(idx);
        return map;
      }
    }
    throw new PlistError(`Unknown object type 0x${marker.toString(16).padStart(2, '0')} at byte ${pos - 1}. The file is damaged or uses a newer format.`);
  };
  return obj(topObject, 0);
}

function readUInt(dv: DataView, pos: number, n: number): number {
  if (pos < 0 || pos + n > dv.byteLength) throw new PlistError('The file is truncated.');
  let v = 0;
  for (let i = 0; i < n; i++) v = v * 256 + dv.getUint8(pos + i);
  return v;
}

function readInt(dv: DataView, pos: number, n: number, unsigned = false): bigint {
  if (pos + n > dv.byteLength) throw new PlistError('The file is truncated.');
  if (n === 8) return unsigned ? dv.getBigUint64(pos) : dv.getBigInt64(pos);
  let v = 0n;
  for (let i = 0; i < n; i++) v = (v << 8n) | BigInt(dv.getUint8(pos + i));
  return v;
}

/* ---------- XML ---------- */

const ENT: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') { const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : m; }
    return ENT[e.toLowerCase()] ?? m;
  });
}

export function parseXml(text: string): PValue {
  const src = text.replace(/^﻿/, '');
  let i = 0;
  const lineAt = (p: number) => src.slice(0, p).split('\n').length;
  const fail = (msg: string): never => { throw new PlistError(`${msg} (line ${lineAt(i)}).`); };
  const skip = () => {
    for (;;) {
      while (i < src.length && /\s/.test(src[i])) i++;
      if (src.startsWith('<?', i)) { const e = src.indexOf('?>', i); if (e < 0) fail('An XML declaration is not closed'); i = e + 2; continue; }
      if (src.startsWith('<!--', i)) { const e = src.indexOf('-->', i); if (e < 0) fail('A comment is not closed'); i = e + 3; continue; }
      if (src.startsWith('<!DOCTYPE', i)) { const e = src.indexOf('>', i); if (e < 0) fail('The DOCTYPE is not closed'); i = e + 1; continue; }
      return;
    }
  };
  const openTag = (): { name: string; selfClose: boolean } => {
    skip();
    if (src[i] !== '<') fail(i >= src.length ? 'The property list ends too early' : 'Expected a tag');
    const m = /^<([A-Za-z][\w-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/.exec(src.slice(i, i + 300));
    if (!m) fail('A tag is broken');
    i += m![0].length;
    return { name: m![1], selfClose: m![3] === '/' };
  };
  const closeTag = (name: string) => {
    skip();
    const t = `</${name}`;
    if (!src.startsWith(t, i)) fail(`Expected </${name}>`);
    i += t.length;
    while (/\s/.test(src[i] || '')) i++;
    if (src[i] !== '>') fail(`Expected </${name}>`);
    i++;
  };
  const textUntil = (name: string): string => {
    let out = '';
    for (;;) {
      if (src.startsWith('<![CDATA[', i)) { const e = src.indexOf(']]>', i); if (e < 0) fail('A CDATA section is not closed'); out += src.slice(i + 9, e); i = e + 3; continue; }
      if (src.startsWith('<!--', i)) { const e = src.indexOf('-->', i); if (e < 0) fail('A comment is not closed'); i = e + 3; continue; }
      const lt = src.indexOf('<', i);
      if (lt < 0) fail(`<${name}> is not closed`);
      if (src.startsWith('<![CDATA[', lt) || src.startsWith('<!--', lt)) { out += decodeEntities(src.slice(i, lt)); i = lt; continue; }
      out += decodeEntities(src.slice(i, lt)); i = lt;
      closeTag(name);
      return out;
    }
  };
  const value = (depth: number): PValue => {
    if (depth > MAX_DEPTH) fail('The property list is nested too deeply');
    const { name, selfClose } = openTag();
    switch (name) {
      case 'true': if (!selfClose) closeTag('true'); return true;
      case 'false': if (!selfClose) closeTag('false'); return false;
      case 'string': return selfClose ? '' : textUntil('string');
      case 'integer': {
        const s = (selfClose ? '' : textUntil('integer')).trim();
        if (!/^[+-]?(\d+|0x[0-9a-f]+)$/i.test(s)) fail(`"${s}" is not a whole number`);
        const neg = s.startsWith('-');
        const body = s.replace(/^[+-]/, '');
        const v = BigInt(body);
        return neg ? -v : v;
      }
      case 'real': {
        const s = (selfClose ? '' : textUntil('real')).trim();
        const low = s.toLowerCase();
        if (low === 'nan') return NaN;
        if (low === '+infinity' || low === 'infinity' || low === 'inf') return Infinity;
        if (low === '-infinity' || low === '-inf') return -Infinity;
        if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) fail(`"${s}" is not a number`);
        return Number(s);
      }
      case 'date': {
        const s = (selfClose ? '' : textUntil('date')).trim();
        const d = new Date(s);
        if (!/^\d{4}-\d{2}-\d{2}T/.test(s) || Number.isNaN(d.getTime())) fail(`"${s}" is not a date`);
        return d;
      }
      case 'data': {
        const s = (selfClose ? '' : textUntil('data')).replace(/\s+/g, '');
        try { return base64ToBytes(s); } catch { return fail('A <data> block is not valid base64'); }
      }
      case 'array': {
        const arr: PValue[] = [];
        if (selfClose) return arr;
        for (;;) { skip(); if (src.startsWith('</array', i)) { closeTag('array'); return arr; } arr.push(value(depth + 1)); }
      }
      case 'dict': {
        const map: PDict = new Map();
        if (selfClose) return map;
        for (;;) {
          skip();
          if (src.startsWith('</dict', i)) { closeTag('dict'); return map; }
          const k = openTag();
          if (k.name !== 'key') fail(`Expected <key> inside <dict> but found <${k.name}>`);
          const key = k.selfClose ? '' : textUntil('key');
          const v = value(depth + 1);
          if (v instanceof Map && v.size === 1 && v.has('CF$UID') && typeof v.get('CF$UID') === 'bigint') map.set(key, new PUid(Number(v.get('CF$UID'))));
          else map.set(key, v);
        }
      }
      default: return fail(`<${name}> is not a property list type`);
    }
  };
  skip();
  if (!src.startsWith('<', i)) {
    if (/^[{(]/.test(src.slice(i))) throw new PlistError('This looks like an old-style (OpenStep) property list. Convert it first with: plutil -convert xml1 file.plist');
    throw new PlistError('This is not an XML property list. It should start with <?xml or <plist>.');
  }
  const root = openTag();
  if (root.name !== 'plist') {
    i = 0; skip();
    const v = value(0);
    return v;
  }
  if (root.selfClose) throw new PlistError('The <plist> element is empty.');
  const v = value(0);
  closeTag('plist');
  skip();
  if (i < src.length) fail('There is extra content after </plist>');
  return v;
}

/* ---------- Writing ---------- */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function isoDate(d: Date): string { return d.toISOString().replace(/\.\d{3}Z$/, 'Z'); }

export function toXml(v: PValue): string {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
  ];
  const w = (x: PValue, ind: string) => {
    if (typeof x === 'string') lines.push(`${ind}<string>${esc(x)}</string>`);
    else if (typeof x === 'bigint') lines.push(`${ind}<integer>${x}</integer>`);
    else if (typeof x === 'number') lines.push(`${ind}<real>${Number.isNaN(x) ? 'nan' : x === Infinity ? '+infinity' : x === -Infinity ? '-infinity' : String(x)}</real>`);
    else if (typeof x === 'boolean') lines.push(`${ind}<${x}/>`);
    else if (x instanceof Date) lines.push(`${ind}<date>${isoDate(x)}</date>`);
    else if (x instanceof Uint8Array) lines.push(`${ind}<data>${bytesToBase64(x)}</data>`);
    else if (x instanceof PUid) { lines.push(`${ind}<dict>`, `${ind}\t<key>CF$UID</key>`, `${ind}\t<integer>${x.value}</integer>`, `${ind}</dict>`); }
    else if (Array.isArray(x)) { if (!x.length) lines.push(`${ind}<array/>`); else { lines.push(`${ind}<array>`); x.forEach((y) => w(y, `${ind}\t`)); lines.push(`${ind}</array>`); } }
    else if (x instanceof Map) {
      if (!x.size) lines.push(`${ind}<dict/>`);
      else { lines.push(`${ind}<dict>`); for (const [k, y] of x) { lines.push(`${ind}\t<key>${esc(k)}</key>`); w(y, `${ind}\t`); } lines.push(`${ind}</dict>`); }
    }
  };
  w(v, '');
  lines.push('</plist>', '');
  return lines.join('\n');
}

/** JSON with plist types kept: {"$date": iso}, {"$data": base64}, {"$uid": n}. Integers keep full precision. */
export function toJson(v: PValue, indent = 2): string {
  const pad = (n: number) => ' '.repeat(n * indent);
  const w = (x: PValue, d: number): string => {
    if (typeof x === 'string') return JSON.stringify(x);
    if (typeof x === 'bigint') return x.toString();
    if (typeof x === 'number') return Number.isFinite(x) ? (Number.isInteger(x) ? `${x}.0` : String(x)) : JSON.stringify({ $real: String(x) });
    if (typeof x === 'boolean') return String(x);
    if (x instanceof Date) return `{ "$date": ${JSON.stringify(isoDate(x))} }`;
    if (x instanceof Uint8Array) return `{ "$data": ${JSON.stringify(bytesToBase64(x))} }`;
    if (x instanceof PUid) return `{ "$uid": ${x.value} }`;
    if (Array.isArray(x)) return x.length ? `[\n${x.map((y) => pad(d + 1) + w(y, d + 1)).join(',\n')}\n${pad(d)}]` : '[]';
    return x.size ? `{\n${[...x].map(([k, y]) => `${pad(d + 1)}${JSON.stringify(k)}: ${w(y, d + 1)}`).join(',\n')}\n${pad(d)}}` : '{}';
  };
  return `${w(v, 0)}\n`;
}

/** JSON text to a plist value. Whole numbers become integers, others reals; {"$date"}, {"$data"}, {"$uid"} map back. */
export function fromJson(text: string): PValue {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch (e) { throw new PlistError(`This JSON does not parse: ${e instanceof Error ? e.message : String(e)}`); }
  const conv = (x: unknown, path: string): PValue => {
    if (x === null) throw new PlistError(`${path || 'The value'} is null, which property lists cannot hold. Remove it or use an empty string.`);
    if (typeof x === 'string' || typeof x === 'boolean') return x;
    if (typeof x === 'number') return Number.isInteger(x) && Math.abs(x) <= Number.MAX_SAFE_INTEGER && !Object.is(x, -0) ? BigInt(x) : x;
    if (Array.isArray(x)) return x.map((y, i) => conv(y, `${path}[${i}]`));
    const o = x as Record<string, unknown>;
    const keys = Object.keys(o);
    if (keys.length === 1) {
      if (keys[0] === '$date' && typeof o.$date === 'string') { const d = new Date(o.$date); if (Number.isNaN(d.getTime())) throw new PlistError(`${path}: "${o.$date}" is not a date.`); return d; }
      if (keys[0] === '$data' && typeof o.$data === 'string') { try { return base64ToBytes(o.$data); } catch { throw new PlistError(`${path}: $data is not valid base64.`); } }
      if (keys[0] === '$uid' && typeof o.$uid === 'number') return new PUid(o.$uid);
      if (keys[0] === '$real' && typeof o.$real === 'string') return Number(o.$real.replace('Infinity', 'Infinity'));
    }
    return new Map(keys.map((k) => [k, conv(o[k], path ? `${path}.${k}` : k)]));
  };
  return conv(raw, '');
}

/* ---------- Helpers ---------- */

export function bytesToBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export function base64ToBytes(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export type Kind = 'dict' | 'array' | 'string' | 'integer' | 'real' | 'boolean' | 'date' | 'data' | 'uid';
export function kindOf(v: PValue): Kind {
  if (typeof v === 'string') return 'string';
  if (typeof v === 'bigint') return 'integer';
  if (typeof v === 'number') return 'real';
  if (typeof v === 'boolean') return 'boolean';
  if (v instanceof Date) return 'date';
  if (v instanceof Uint8Array) return 'data';
  if (v instanceof PUid) return 'uid';
  return Array.isArray(v) ? 'array' : 'dict';
}

/** Read any plist bytes: binary first, then XML text. */
export function parseAny(bytes: Uint8Array): { value: PValue; format: 'binary' | 'xml' } {
  if (bytes.length >= 6 && String.fromCharCode(...bytes.subarray(0, 6)) === 'bplist') return { value: parseBinary(bytes), format: 'binary' };
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { throw new PlistError('This file is neither a binary property list nor text. Choose a .plist file.'); }
  if (text.includes('\u0000')) throw new PlistError('This file is neither a binary property list nor text. Choose a .plist file.');
  return { value: parseXml(text), format: 'xml' };
}

/** Count of every value, for the summary line. */
export function countValues(v: PValue): number {
  if (Array.isArray(v)) return 1 + v.reduce((n: number, x) => n + countValues(x), 0);
  if (v instanceof Map) { let n = 1; for (const x of v.values()) n += countValues(x); return n; }
  return 1;
}

/** Values cross the worker boundary by structured clone, which drops the PUid class. Mark and revive them. */
export function markUids(v: PValue): unknown {
  if (v instanceof PUid) return { __helpytoolsUid: v.value };
  if (Array.isArray(v)) return v.map(markUids);
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [k, markUids(x)]));
  return v;
}
export function reviveUids(v: unknown): PValue {
  if (Array.isArray(v)) return v.map(reviveUids);
  if (v instanceof Map) return new Map([...v].map(([k, x]) => [k, reviveUids(x)]));
  if (v && typeof v === 'object' && !(v instanceof Date) && !(v instanceof Uint8Array) && '__helpytoolsUid' in v) return new PUid((v as { __helpytoolsUid: number }).__helpytoolsUid);
  return v as PValue;
}
