/**
 * A strict JSON parser that keeps number and string literals exactly as written (so big integers and escapes
 * survive formatting), reports errors with line and column, and formats or minifies the result.
 */

export type JNode =
  | { t: 'o'; k: string[]; v: JNode[] }
  | { t: 'a'; v: JNode[] }
  | { t: 's'; raw: string }
  | { t: 'n'; raw: string }
  | { t: 'b'; v: boolean }
  | { t: 'z' };

export class JsonError extends Error {
  constructor(message: string, public pos: number, public line = 1, public column = 1) { super(message); this.name = 'JsonError'; }
}

export const MAX_DEPTH = 2000;

const WS = new Set([0x20, 0x09, 0x0a, 0x0d]);

export function lineCol(text: string, pos: number): { line: number; column: number } {
  let line = 1, last = -1;
  for (let i = 0; i < pos && i < text.length; i++) if (text.charCodeAt(i) === 10) { line++; last = i; }
  return { line, column: pos - last };
}

function describe(ch: string | undefined): string {
  if (ch === undefined) return 'the end of the input';
  if (ch === '\n') return 'a line break';
  if (ch === '\t') return 'a tab';
  if (ch === ' ') return 'a space';
  return `'${ch}'`;
}

export function parseJson(input: string): JNode {
  let text = input;
  let offset = 0;
  if (text.charCodeAt(0) === 0xfeff) { text = text.slice(1); offset = 1; }
  let i = 0;
  const n = text.length;
  const fail = (msg: string, at = i): never => {
    const { line, column } = lineCol(input, at + offset);
    throw new JsonError(msg, at + offset, line, column);
  };
  const ws = () => {
    while (i < n) {
      const c = text.charCodeAt(i);
      if (WS.has(c)) { i++; continue; }
      if (c === 0x2f && (text[i + 1] === '/' || text[i + 1] === '*')) fail('Comments are not allowed in JSON.');
      break;
    }
  };
  const str = (): string => {
    const start = i;
    i++; // opening quote
    for (;;) {
      if (i >= n) fail('This string is never closed: add the missing double quote.', start);
      const c = text.charCodeAt(i);
      if (c === 0x22) { i++; return text.slice(start, i); }
      if (c === 0x5c) {
        const e = text[i + 1];
        if (e === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) fail('Invalid \\u escape: it needs exactly four hex digits.');
          i += 6; continue;
        }
        if (e === undefined || !'"\\/bfnrt'.includes(e)) fail(`Invalid escape sequence \\${e ?? ''} in a string.`);
        i += 2; continue;
      }
      if (c < 0x20) fail('Line breaks and tabs inside a string must be escaped (as \\n and \\t).');
      i++;
    }
  };
  const num = (): string => {
    const start = i;
    if (text[i] === '-') i++;
    if (text[i] === '0') {
      i++;
      if (/[0-9]/.test(text[i] || '')) fail('Numbers cannot start with a leading zero.', start);
    } else if (/[1-9]/.test(text[i] || '')) {
      while (/[0-9]/.test(text[i] || '')) i++;
    } else fail('Invalid number.', start);
    if (text[i] === '.') {
      i++;
      if (!/[0-9]/.test(text[i] || '')) fail('Invalid number: a decimal point must be followed by digits.', start);
      while (/[0-9]/.test(text[i] || '')) i++;
    }
    if (text[i] === 'e' || text[i] === 'E') {
      i++;
      if (text[i] === '+' || text[i] === '-') i++;
      if (!/[0-9]/.test(text[i] || '')) fail('Invalid number: the exponent needs digits.', start);
      while (/[0-9]/.test(text[i] || '')) i++;
    }
    return text.slice(start, i);
  };
  const word = (w: string, node: JNode): JNode => {
    if (text.startsWith(w, i)) { i += w.length; return node; }
    return fail(`Expected a value but found ${describe(text[i])}.`);
  };
  const value = (depth: number): JNode => {
    if (depth > MAX_DEPTH) fail(`This JSON is nested more than ${MAX_DEPTH} levels deep, which is too deep to format here.`);
    ws();
    const ch = text[i];
    switch (ch) {
      case '{': {
        i++;
        const k: string[] = [], v: JNode[] = [];
        let lastComma = i;
        ws();
        if (text[i] === '}') { i++; return { t: 'o', k, v }; }
        for (;;) {
          ws();
          if (text[i] === '"') k.push(str());
          else if (text[i] === '}') fail("Trailing comma: remove the ',' before '}'.", lastComma);
          else if (text[i] === "'") fail('Property names must use double quotes, not single quotes.');
          else if (i >= n) fail('The JSON ends too early: an object is not closed with }.');
          else fail(`Property names must be in double quotes, found ${describe(text[i])}.`);
          ws();
          if (text[i] !== ':') fail(`Expected ':' after the property name but found ${describe(text[i])}.`);
          i++;
          v.push(value(depth + 1));
          ws();
          if (text[i] === ',') { lastComma = i; i++; continue; }
          if (text[i] === '}') { i++; return { t: 'o', k, v }; }
          if (i >= n) fail('The JSON ends too early: an object is not closed with }.');
          fail(`Expected ',' or '}' after a property value but found ${describe(text[i])}.`);
        }
      }
      case '[': {
        i++;
        const v: JNode[] = [];
        let lastArrComma = i;
        ws();
        if (text[i] === ']') { i++; return { t: 'a', v }; }
        for (;;) {
          ws();
          if (text[i] === ']') fail("Trailing comma: remove the ',' before ']'.", lastArrComma);
          v.push(value(depth + 1));
          ws();
          if (text[i] === ',') { lastArrComma = i; i++; continue; }
          if (text[i] === ']') { i++; return { t: 'a', v }; }
          if (i >= n) fail('The JSON ends too early: an array is not closed with ].');
          fail(`Expected ',' or ']' after an array item but found ${describe(text[i])}.`);
        }
      }
      case '"': return { t: 's', raw: str() };
      case "'": return fail('Strings must use double quotes, not single quotes.');
      case 't': return word('true', { t: 'b', v: true });
      case 'f': return word('false', { t: 'b', v: false });
      case 'n': return word('null', { t: 'z' });
      case undefined: return fail(i === 0 || !text.trim() ? 'The input is empty.' : 'The JSON ends too early: a value is missing.');
      default:
        if (ch === '-' || (ch >= '0' && ch <= '9')) return { t: 'n', raw: num() };
        if (text.startsWith('undefined', i) || text.startsWith('NaN', i) || text.startsWith('Infinity', i)) fail(`${text.slice(i).match(/^\w+/)![0]} is not valid in JSON. Use null or a number.`);
        return fail(`Expected a value (object, array, string, number, true, false or null) but found ${describe(ch)}.`);
    }
  };
  const root = value(0);
  ws();
  if (i < n) fail(`Unexpected ${describe(text[i])} after the end of the JSON value.`);
  return root;
}

export type Indent = '2' | '4' | 'tab';

export function keyOf(raw: string): string {
  try { return JSON.parse(raw) as string; } catch { return raw.slice(1, -1); }
}

/** Format (indent set) or minify (indent ''). Keeps literals as written. */
export function stringify(node: JNode, indent: string, sortKeys = false): string {
  const out: string[] = [];
  const nl = indent ? '\n' : '';
  const colon = indent ? ': ' : ':';
  const walk = (nd: JNode, pad: string) => {
    switch (nd.t) {
      case 'o': {
        if (!nd.k.length) { out.push('{}'); return; }
        let order = nd.k.map((_, j) => j);
        if (sortKeys) {
          const dec = nd.k.map(keyOf);
          order = order.sort((a, b) => (dec[a] < dec[b] ? -1 : dec[a] > dec[b] ? 1 : a - b));
        }
        const inner = pad + indent;
        out.push('{', nl);
        order.forEach((j, x) => {
          out.push(inner, nd.k[j], colon);
          walk(nd.v[j], inner);
          if (x < order.length - 1) out.push(',');
          out.push(nl);
        });
        out.push(pad, '}');
        return;
      }
      case 'a': {
        if (!nd.v.length) { out.push('[]'); return; }
        const inner = pad + indent;
        out.push('[', nl);
        nd.v.forEach((c, x) => {
          out.push(inner);
          walk(c, inner);
          if (x < nd.v.length - 1) out.push(',');
          out.push(nl);
        });
        out.push(pad, ']');
        return;
      }
      case 's': case 'n': out.push(nd.raw); return;
      case 'b': out.push(nd.v ? 'true' : 'false'); return;
      case 'z': out.push('null');
    }
  };
  walk(node, '');
  return out.join('');
}

export const indentString = (i: Indent) => (i === 'tab' ? '\t' : ' '.repeat(Number(i)));

export interface Stats { keys: number; arrays: number; objects: number; values: number; depth: number }

export function stats(node: JNode): Stats {
  const s: Stats = { keys: 0, arrays: 0, objects: 0, values: 0, depth: 0 };
  const walk = (nd: JNode, d: number) => {
    s.values++;
    if (d > s.depth) s.depth = d;
    if (nd.t === 'o') { s.objects++; s.keys += nd.k.length; nd.v.forEach((c) => walk(c, d + 1)); }
    else if (nd.t === 'a') { s.arrays++; nd.v.forEach((c) => walk(c, d + 1)); }
  };
  walk(node, 0);
  return s;
}

export interface ProcessInput { text: string; indent: Indent; sortKeys: boolean }
export type ProcessResult =
  | { ok: true; formatted: string; minified: string; stats: Stats; ast: JNode }
  | { ok: false; message: string; line: number; column: number; pos: number };

export function processJson({ text, indent, sortKeys }: ProcessInput): ProcessResult {
  try {
    const ast = parseJson(text);
    return { ok: true, formatted: stringify(ast, indentString(indent), sortKeys), minified: stringify(ast, '', sortKeys), stats: stats(ast), ast };
  } catch (e) {
    if (e instanceof JsonError) return { ok: false, message: e.message, line: e.line, column: e.column, pos: e.pos };
    return { ok: false, message: e instanceof Error ? e.message : String(e), line: 1, column: 1, pos: 0 };
  }
}

/** The offending line with a caret under the column, for the error panel. */
export function codeFrame(text: string, line: number, column: number): string {
  const lines = text.split('\n');
  const src = (lines[line - 1] ?? '').replace(/\t/g, ' ');
  const start = Math.max(0, column - 40);
  const shown = src.slice(start, start + 80);
  const lead = start > 0 ? '...' : '';
  const gutter = `${line} | `;
  return `${gutter}${lead}${shown}\n${' '.repeat(gutter.length + lead.length + Math.max(0, column - 1 - start))}^`;
}
