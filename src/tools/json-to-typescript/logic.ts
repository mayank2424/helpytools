/**
 * Infer TypeScript interfaces from a JSON sample. Arrays of objects are merged, so a key missing from some
 * items becomes optional and differing value types become a union.
 */

interface ObjShape { fields: Map<string, { shape: Shape; count: number }>; count: number }
interface Shape { prims: Set<'string' | 'number' | 'boolean' | 'null'>; obj?: ObjShape; arr?: Shape; arrSeen: boolean }

const empty = (): Shape => ({ prims: new Set(), arrSeen: false });

function add(shape: Shape, v: unknown): Shape {
  if (v === null) shape.prims.add('null');
  else if (Array.isArray(v)) {
    shape.arrSeen = true;
    if (!shape.arr) shape.arr = empty();
    for (const x of v) add(shape.arr, x);
  } else if (typeof v === 'object') {
    if (!shape.obj) shape.obj = { fields: new Map(), count: 0 };
    const o = shape.obj;
    o.count++;
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      let f = o.fields.get(k);
      if (!f) { f = { shape: empty(), count: 0 }; o.fields.set(k, f); }
      f.count++;
      add(f.shape, x);
    }
  } else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') shape.prims.add(typeof v as 'string' | 'number' | 'boolean');
  return shape;
}

export interface TsOptions {
  rootName: string;
  style: 'interface' | 'type';
  /** Keys missing from some array items become optional. */
  optional: boolean;
  /** Prefix each property with readonly. */
  readonly: boolean;
  /** export keyword on each declaration. */
  exported: boolean;
}

export const DEFAULTS: TsOptions = { rootName: 'Root', style: 'interface', optional: true, readonly: false, exported: true };

export function pascal(s: string): string {
  const words = s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean);
  let out = words.map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  if (!out) out = 'Item';
  if (/^[0-9]/.test(out)) out = `T${out}`;
  return out;
}

/** "items" to "Item", "categories" to "Category", "status" stays. */
export function singular(s: string): string {
  if (/ies$/i.test(s) && s.length > 4) return s.slice(0, -3) + 'y';
  if (/(ss|us|is)$/i.test(s)) return s;
  if (/s$/i.test(s) && s.length > 3) return s.slice(0, -1);
  return s;
}

const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const propName = (k: string) => (IDENT.test(k) ? k : JSON.stringify(k));

export function toTypeScript(value: unknown, opts: Partial<TsOptions> = {}): string {
  const o: TsOptions = { ...DEFAULTS, ...opts };
  const rootName = pascal(o.rootName || 'Root');
  const decls: { name: string; body: string }[] = [];
  const byBody = new Map<string, string>();
  const used = new Set<string>([rootName]);
  const ex = o.exported ? 'export ' : '';

  const uniqueName = (hint: string) => {
    let n = pascal(hint);
    if (!used.has(n)) { used.add(n); return n; }
    let i = 2;
    while (used.has(`${n}${i}`)) i++;
    n = `${n}${i}`; used.add(n); return n;
  };

  const objBody = (obj: ObjShape): string => {
    const lines: string[] = [];
    for (const [k, f] of obj.fields) {
      const opt = o.optional && f.count < obj.count ? '?' : '';
      lines.push(`  ${o.readonly ? 'readonly ' : ''}${propName(k)}${opt}: ${typeOf(f.shape, k)};`);
    }
    return lines.join('\n');
  };

  const declare = (obj: ObjShape, hint: string, fixed?: string): string => {
    const slot = { name: fixed || '', body: '' };
    // Reserve the position first so parents print before their children.
    decls.push(slot);
    const body = objBody(obj);
    const same = byBody.get(body);
    if (same && !fixed) { decls.splice(decls.indexOf(slot), 1); return same; }
    slot.name = fixed || uniqueName(hint);
    slot.body = body;
    if (!byBody.has(body)) byBody.set(body, slot.name);
    return slot.name;
  };

  function typeOf(shape: Shape, hint: string): string {
    const parts: string[] = [];
    if (shape.obj) parts.push(declare(shape.obj, hint));
    if (shape.arrSeen) {
      const el = shape.arr && (shape.arr.prims.size || shape.arr.obj || shape.arr.arrSeen) ? typeOf(shape.arr, singular(hint)) : 'unknown';
      parts.push(el.includes(' | ') ? `(${el})[]` : `${el}[]`);
    }
    for (const p of ['string', 'number', 'boolean'] as const) if (shape.prims.has(p)) parts.push(p);
    if (shape.prims.has('null')) parts.push('null');
    return parts.length ? parts.join(' | ') : 'unknown';
  }

  const shape = add(empty(), value);
  if (shape.obj && !shape.arrSeen && !shape.prims.size) {
    declare(shape.obj, rootName, rootName);
  } else {
    const t = typeOf(shape, singular(rootName) === rootName ? `${rootName}Item` : singular(rootName));
    decls.unshift({ name: rootName, body: `\u0000${t}` });
  }

  return decls.map((d) => {
    if (d.body.startsWith('\u0000')) return `${ex}type ${d.name} = ${d.body.slice(1)};`;
    const block = d.body ? `{\n${d.body}\n}` : '{}';
    return o.style === 'type' ? `${ex}type ${d.name} = ${block};` : `${ex}interface ${d.name} ${block}`;
  }).join('\n\n') + '\n';
}
