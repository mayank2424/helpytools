/** Structural JSON diff: what was added, removed or changed, by path. Key order does not matter. */
export interface Change { path: string; kind: 'added' | 'removed' | 'changed'; before?: unknown; after?: unknown }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const key = (p: string, k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? (p ? `${p}.${k}` : k) : `${p}[${JSON.stringify(k)}]`);

export function diffJson(a: unknown, b: unknown, path = ''): Change[] {
  if (isObj(a) && isObj(b)) {
    const out: Change[] = [];
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const p = key(path, k);
      if (!(k in b)) out.push({ path: p, kind: 'removed', before: a[k] });
      else if (!(k in a)) out.push({ path: p, kind: 'added', after: b[k] });
      else out.push(...diffJson(a[k], b[k], p));
    }
    return out;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const out: Change[] = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const p = `${path}[${i}]`;
      if (i >= b.length) out.push({ path: p, kind: 'removed', before: a[i] });
      else if (i >= a.length) out.push({ path: p, kind: 'added', after: b[i] });
      else out.push(...diffJson(a[i], b[i], p));
    }
    return out;
  }
  return Object.is(a, b) ? [] : [{ path: path || '(root)', kind: 'changed', before: a, after: b }];
}

export function parseSide(text: string, name: string): { ok: true; value: unknown } | { ok: false; error: string } {
  if (!text.trim()) return { ok: false, error: `Paste JSON into the ${name} box.` };
  try { return { ok: true, value: JSON.parse(text) }; } catch (e) { return { ok: false, error: `The ${name} box is not valid JSON: ${e instanceof Error ? e.message : String(e)}` }; }
}

export const show = (v: unknown) => { const s = JSON.stringify(v); return s === undefined ? 'undefined' : s.length > 120 ? `${s.slice(0, 117)}...` : s; };
