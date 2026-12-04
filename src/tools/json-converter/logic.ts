/**
 * Convert between JSON, YAML, TOML and XML. Parsers load on demand so the page stays small.
 */
import { parseJson, JsonError } from '../json-formatter/logic';

export type Fmt = 'json' | 'yaml' | 'toml' | 'xml';

export const FORMATS: { value: Fmt; label: string; ext: string; mime: string }[] = [
  { value: 'json', label: 'JSON', ext: 'json', mime: 'application/json' },
  { value: 'yaml', label: 'YAML', ext: 'yaml', mime: 'application/yaml' },
  { value: 'toml', label: 'TOML', ext: 'toml', mime: 'application/toml' },
  { value: 'xml', label: 'XML', ext: 'xml', mime: 'application/xml' },
];

export class ConvertError extends Error {
  constructor(message: string) { super(message); this.name = 'ConvertError'; }
}

/** JSON.parse with a readable message (line and column) when it fails. */
export function jsonParse(text: string): unknown {
  try { return JSON.parse(text); } catch {
    try { parseJson(text); } catch (e) {
      if (e instanceof JsonError) throw new ConvertError(`Invalid JSON at line ${e.line}, column ${e.column}: ${e.message}`);
    }
    throw new ConvertError('This is not valid JSON.');
  }
}

/** Best guess at the input format from its first characters. */
export function detect(text: string): Fmt {
  const t = text.replace(/^﻿/, '').trimStart();
  if (t.startsWith('<')) return 'xml';
  if (t.startsWith('{') || t.startsWith('[') || t.startsWith('"')) return 'json';
  // TOML: [table] headers or key = value lines.
  const lines = t.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const first = lines[0] || '';
  if (/^\[\[?[A-Za-z0-9_."' -]+\]\]?$/.test(first) || /^[A-Za-z0-9_."-]+\s*=\s*\S/.test(first)) return 'toml';
  return 'yaml';
}

/** Dates and other library objects become plain JSON values. */
const plain = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? x.toString() : x)) ?? 'null');

export async function parse(text: string, fmt: Fmt): Promise<unknown> {
  if (!text.trim()) throw new ConvertError('The input is empty.');
  switch (fmt) {
    case 'json': return jsonParse(text);
    case 'yaml': {
      const { load, YAMLException } = await import('js-yaml');
      try { return plain(load(text)); } catch (e) {
        if (e instanceof YAMLException && e.mark) throw new ConvertError(`Invalid YAML at line ${e.mark.line + 1}, column ${e.mark.column + 1}: ${e.reason}.`);
        throw new ConvertError(`Invalid YAML: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    case 'toml': {
      const { parse: tparse, TomlError } = await import('smol-toml');
      try { return plain(tparse(text)); } catch (e) {
        if (e instanceof TomlError) throw new ConvertError(`Invalid TOML at line ${e.line}, column ${e.column}: ${e.message.split('\n')[0].replace(/^Invalid TOML document: /, '')}.`);
        throw new ConvertError(`Invalid TOML: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    case 'xml': {
      const { XMLParser, XMLValidator } = await import('fast-xml-parser');
      const v = XMLValidator.validate(text);
      if (v !== true) throw new ConvertError(`Invalid XML at line ${v.err.line}, column ${v.err.col}: ${v.err.msg}`);
      const p = new XMLParser({
        ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text', ignoreDeclaration: true, ignorePiTags: true,
        parseTagValue: true, numberParseOptions: { leadingZeros: false, hex: false, eNotation: true }, trimValues: true,
      });
      return p.parse(text);
    }
  }
}

export interface Converted { text: string; notes: string[] }

/** Remove nulls (TOML cannot express them) and say where they were. */
export function dropNulls(v: unknown, path: string, dropped: string[]): unknown {
  if (Array.isArray(v)) return v.filter((x, i) => { if (x === null) { dropped.push(`${path}[${i}]`); return false; } return true; }).map((x, i) => dropNulls(x, `${path}[${i}]`, dropped));
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      const p = path ? `${path}.${k}` : k;
      if (x === null) { dropped.push(p); continue; }
      out[k] = dropNulls(x, p, dropped);
    }
    return out;
  }
  return v;
}

export async function serialize(value: unknown, fmt: Fmt, indent = 2): Promise<Converted> {
  const notes: string[] = [];
  switch (fmt) {
    case 'json': return { text: JSON.stringify(value, null, indent) ?? 'null', notes };
    case 'yaml': {
      const { dump } = await import('js-yaml');
      return { text: dump(value, { indent, lineWidth: -1, noRefs: true }), notes };
    }
    case 'toml': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ConvertError('TOML needs an object (key and value pairs) at the top level, not a list or a single value.');
      const dropped: string[] = [];
      const clean = dropNulls(value, '', dropped) as Record<string, unknown>;
      const { stringify } = await import('smol-toml');
      let text: string;
      try { text = stringify(clean); } catch (e) { throw new ConvertError(`This data cannot be written as TOML: ${e instanceof Error ? e.message : String(e)}`); }
      if (dropped.length) notes.push(`TOML has no null value, so ${dropped.length === 1 ? 'this key was' : 'these keys were'} left out: ${dropped.slice(0, 8).join(', ')}${dropped.length > 8 ? ` and ${dropped.length - 8} more` : ''}.`);
      return { text: text.endsWith('\n') ? text : `${text}\n`, notes };
    }
    case 'xml': {
      const { XMLBuilder, XMLValidator } = await import('fast-xml-parser');
      let root = value;
      const keys = value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value) : [];
      const single = keys.length === 1 && !keys[0].startsWith('@') && !Array.isArray((value as Record<string, unknown>)[keys[0]]);
      if (!single) { root = { root: value }; notes.push('XML needs one root element, so the data was wrapped in <root>.'); }
      if (Array.isArray(value)) root = { root: { item: value } };
      const b = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text', format: true, indentBy: ' '.repeat(indent), suppressEmptyNode: true });
      const body = String(b.build(root)).trim();
      const v = XMLValidator.validate(body);
      if (v !== true) throw new ConvertError(`This data cannot be written as XML: ${v.err.msg}`);
      return { text: `<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`, notes };
    }
  }
}

export async function convert(text: string, from: Fmt, to: Fmt, indent = 2): Promise<Converted> {
  return serialize(await parse(text, from), to, indent);
}
