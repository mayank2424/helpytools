/**
 * Semantic versioning (semver.org 2.0.0) and npm style ranges, following node-semver's rules:
 * comparators, x-ranges, tilde, caret, hyphen ranges, || unions and the prerelease rule.
 */

export type Ident = string | number;
export interface SemVer { major: number; minor: number; patch: number; pre: Ident[]; build: string[] }
export type Err = { error: string };

const NUM = '0|[1-9]\\d*';
const PRE_ID = `(?:${NUM}|\\d*[a-zA-Z-][a-zA-Z0-9-]*)`;
const FULL = new RegExp(`^v?=?\\s*(${NUM})\\.(${NUM})\\.(${NUM})(?:-(${PRE_ID}(?:\\.${PRE_ID})*))?(?:\\+([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?$`);

const idents = (s?: string): Ident[] => (s ? s.split('.').map((x) => (/^\d+$/.test(x) ? Number(x) : x)) : []);

export function parseVersion(input: string): SemVer | Err {
  const s = input.trim();
  const m = s.match(FULL);
  if (!m) {
    if (/^v?\d+(\.\d+)?$/.test(s)) return { error: `${s} is not a full version. Write all three parts, like ${s.replace(/^v/, '')}${s.split('.').length === 1 ? '.0.0' : '.0'}.` };
    if (/(^|\.)0\d/.test(s)) return { error: `${s} has a leading zero, which semver does not allow.` };
    return { error: `${s || 'That'} is not a valid version. A version looks like 1.4.2 or 2.0.0-beta.1.` };
  }
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), pre: idents(m[4]), build: m[5] ? m[5].split('.') : [] };
}

export const fmt = (v: SemVer) => `${v.major}.${v.minor}.${v.patch}${v.pre.length ? `-${v.pre.join('.')}` : ''}`;

function cmpIdent(a: Ident, b: Ident): number {
  const an = typeof a === 'number', bn = typeof b === 'number';
  if (an && bn) return a === b ? 0 : a < b ? -1 : 1;
  if (an) return -1;
  if (bn) return 1;
  return a === b ? 0 : a < b ? -1 : 1;
}

/** Precedence per semver 2.0.0 section 11 (build metadata ignored). */
export function compare(a: SemVer, b: SemVer): number {
  for (const k of ['major', 'minor', 'patch'] as const) if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
  if (!a.pre.length && !b.pre.length) return 0;
  if (!a.pre.length) return 1;
  if (!b.pre.length) return -1;
  for (let i = 0; ; i++) {
    if (i >= a.pre.length && i >= b.pre.length) return 0;
    if (i >= a.pre.length) return -1;
    if (i >= b.pre.length) return 1;
    const c = cmpIdent(a.pre[i], b.pre[i]);
    if (c) return c;
  }
}

export type Op = '<' | '<=' | '>' | '>=' | '=';
export interface Comparator { op: Op; v: SemVer }
export interface CompSet { comps: Comparator[]; any: boolean; none: boolean; notes: string[] }
export interface Range { sets: CompSet[]; text: string }

const V = (major: number, minor: number, patch: number, pre: Ident[] = []): SemVer => ({ major, minor, patch, pre, build: [] });
const ZERO_PRE: Ident[] = [0];

interface Partial { M: number | null; m: number | null; p: number | null; pre: Ident[]; raw: string }
const PARTIAL = /^v?=?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

function parsePartial(s: string): Partial | Err {
  const m = s.match(PARTIAL);
  if (!m) return { error: `"${s}" is not a version or version pattern. Use forms like 1.2.3, 1.2, 1.x or *.` };
  const n = (x?: string) => (x === undefined || /^[xX*]$/.test(x) ? null : Number(x));
  let M = n(m[1]), mi = n(m[2]), p = n(m[3]);
  if (M === null) { mi = null; p = null; }
  if (mi === null) p = null;
  if (m[4] !== undefined && p === null) return { error: `"${s}" has a prerelease tag but not all three numbers. Write it like 1.2.3-beta.` };
  if ([m[1], m[2], m[3]].some((x) => x && /^0\d/.test(x))) return { error: `"${s}" has a leading zero, which semver does not allow.` };
  return { M, m: mi, p, pre: idents(m[4]), raw: s };
}

const show = (p: Partial) => p.raw.replace(/^[v=]+/, '');

/** Turn one operator plus partial into plain comparators, with a sentence explaining it. */
function desugar(op: string, p: Partial): { comps: Comparator[]; none?: boolean; note: string } {
  const { M, m, p: pa, pre } = p;
  const full = M !== null && m !== null && pa !== null;
  const raw = `${op}${show(p)}`;
  if (op === '' || op === '=') {
    if (M === null) return { comps: [], note: `${raw || '*'} matches any version.` };
    if (m === null) return { comps: [{ op: '>=', v: V(M, 0, 0) }, { op: '<', v: V(M + 1, 0, 0, ZERO_PRE) }], note: `${raw} means any ${M}.x.x version.` };
    if (pa === null) return { comps: [{ op: '>=', v: V(M, m, 0) }, { op: '<', v: V(M, m + 1, 0, ZERO_PRE) }], note: `${raw} means any ${M}.${m}.x version.` };
    return { comps: [{ op: '=', v: V(M, m, pa, pre) }], note: `${raw} means exactly ${fmt(V(M, m, pa, pre))}.` };
  }
  if (op === '~' || op === '~>') {
    if (M === null) return { comps: [], note: `${raw} matches any version.` };
    if (m === null) return { comps: [{ op: '>=', v: V(M, 0, 0) }, { op: '<', v: V(M + 1, 0, 0, ZERO_PRE) }], note: `${raw} allows any ${M}.x.x version.` };
    return { comps: [{ op: '>=', v: V(M, m, pa ?? 0, full ? pre : []) }, { op: '<', v: V(M, m + 1, 0, ZERO_PRE) }], note: `${raw} allows patch updates: ${full ? `${fmt(V(M, m, pa!, pre))} or newer` : `any ${M}.${m}.x`} but below ${M}.${m + 1}.0.` };
  }
  if (op === '^') {
    if (M === null) return { comps: [], note: `${raw} matches any version.` };
    if (m === null) return { comps: [{ op: '>=', v: V(M, 0, 0) }, { op: '<', v: V(M + 1, 0, 0, ZERO_PRE) }], note: `${raw} allows any ${M}.x.x version.` };
    const lower = V(M, m, pa ?? 0, full ? pre : []);
    let upper: SemVer, why: string;
    if (M > 0) { upper = V(M + 1, 0, 0, ZERO_PRE); why = `the major version (${M}) stays the same`; }
    else if (m > 0 || pa === null) { upper = V(0, m + 1, 0, ZERO_PRE); why = `for 0.x versions, the minor version (0.${m}) stays the same`; }
    else { upper = V(0, 0, pa + 1, ZERO_PRE); why = `for 0.0.x versions, only this exact patch (0.0.${pa}) is allowed`; }
    return { comps: [{ op: '>=', v: lower }, { op: '<', v: upper }], note: `${raw} allows updates that do not change the left-most non-zero number: ${why}. That is ${fmt(lower)} or newer, below ${upper.major}.${upper.minor}.${upper.patch}.` };
  }
  if (op === '>') {
    if (M === null) return { comps: [], none: true, note: `${raw} matches nothing: no version is greater than every version.` };
    if (m === null) return { comps: [{ op: '>=', v: V(M + 1, 0, 0) }], note: `${raw} means ${M + 1}.0.0 or newer.` };
    if (pa === null) return { comps: [{ op: '>=', v: V(M, m + 1, 0) }], note: `${raw} means ${M}.${m + 1}.0 or newer.` };
    return { comps: [{ op: '>', v: V(M, m, pa, pre) }], note: `${raw} means newer than ${fmt(V(M, m, pa, pre))}.` };
  }
  if (op === '>=') {
    if (M === null) return { comps: [], note: `${raw} matches any version.` };
    const v = V(M, m ?? 0, pa ?? 0, full ? pre : []);
    return { comps: [{ op: '>=', v }], note: `${raw} means ${fmt(v)} or newer.` };
  }
  if (op === '<') {
    if (M === null) return { comps: [], none: true, note: `${raw} matches nothing: no version is lower than every version.` };
    const v = full ? V(M, m!, pa!, pre) : V(M, m ?? 0, 0, ZERO_PRE);
    return { comps: [{ op: '<', v }], note: `${raw} means older than ${full ? fmt(v) : `${v.major}.${v.minor}.0`}${full ? '' : ', prereleases of it excluded'}.` };
  }
  // <=
  if (M === null) return { comps: [], note: `${raw} matches any version.` };
  if (m === null) return { comps: [{ op: '<', v: V(M + 1, 0, 0, ZERO_PRE) }], note: `${raw} means any version up to and including ${M}.x.x.` };
  if (pa === null) return { comps: [{ op: '<', v: V(M, m + 1, 0, ZERO_PRE) }], note: `${raw} means any version up to and including ${M}.${m}.x.` };
  return { comps: [{ op: '<=', v: V(M, m, pa, pre) }], note: `${raw} means ${fmt(V(M, m, pa, pre))} or older.` };
}

const HYPHEN = /^\s*(\S+)\s+-\s+(\S+)\s*$/;

export function parseRange(input: string): Range | Err {
  const text = input.trim();
  const sets: CompSet[] = [];
  for (const rawSet of text.split('||')) {
    const s = rawSet.trim();
    const set: CompSet = { comps: [], any: false, none: false, notes: [] };
    const hy = s.match(HYPHEN);
    if (hy) {
      const a = parsePartial(hy[1]); if ('error' in a) return a;
      const b = parsePartial(hy[2]); if ('error' in b) return b;
      if (a.M !== null) set.comps.push({ op: '>=', v: V(a.M, a.m ?? 0, a.p ?? 0, a.p !== null ? a.pre : []) });
      if (b.M !== null) {
        if (b.m === null) set.comps.push({ op: '<', v: V(b.M + 1, 0, 0, ZERO_PRE) });
        else if (b.p === null) set.comps.push({ op: '<', v: V(b.M, b.m + 1, 0, ZERO_PRE) });
        else set.comps.push({ op: '<=', v: V(b.M, b.m, b.p, b.pre) });
      }
      set.notes.push(`${show(a)} - ${show(b)} is an inclusive range: from ${show(a)} up to and including ${show(b)}${b.p === null && b.M !== null ? ` (any ${show(b)} version)` : ''}.`);
    } else {
      const tokens = s.replace(/(~>?|\^|<=|>=|<|>|=)\s+/g, '$1').split(/\s+/).filter(Boolean);
      if (!tokens.length) set.notes.push('An empty range matches any version.');
      for (const t of tokens) {
        const m = t.match(/^(~>?|\^|<=|>=|<|>|=)?(.*)$/)!;
        if (!m[2]) return { error: `"${t}" is an operator without a version. Write it like ${t}1.2.3.` };
        const p = parsePartial(m[2]);
        if ('error' in p) return p;
        const d = desugar(m[1] || '', p);
        set.comps.push(...d.comps);
        if (d.none) set.none = true;
        set.notes.push(d.note);
      }
    }
    set.any = !set.none && set.comps.length === 0;
    sets.push(set);
  }
  return { sets, text };
}

export const compText = (c: Comparator) => `${c.op === '=' ? '' : c.op}${fmt(c.v)}`;
export const setText = (s: CompSet) => (s.none ? '<0.0.0-0' : s.any ? '*' : s.comps.map(compText).join(' '));
export const rangeText = (r: Range) => r.sets.map(setText).join(' || ');

export function testComp(v: SemVer, c: Comparator): boolean {
  const x = compare(v, c.v);
  switch (c.op) {
    case '<': return x < 0;
    case '<=': return x <= 0;
    case '>': return x > 0;
    case '>=': return x >= 0;
    case '=': return x === 0;
  }
}

const OP_WORDS: Record<Op, string> = { '<': 'lower than', '<=': 'at most', '>': 'higher than', '>=': 'at least', '=': 'exactly' };
const cv = (c: Comparator) => (c.v.pre.length === 1 && c.v.pre[0] === 0 && c.op === '<' ? `${c.v.major}.${c.v.minor}.${c.v.patch} (its prereleases excluded)` : fmt(c.v));

export interface Verdict { ok: boolean; set?: number; reason: string }

export function check(version: SemVer, range: Range, includePrerelease = false): Verdict {
  const vs = fmt(version);
  const reasons: string[] = [];
  for (let i = 0; i < range.sets.length; i++) {
    const s = range.sets[i];
    const label = range.sets.length > 1 ? `Set ${i + 1} (${setText(s)})` : 'It';
    if (s.none) { reasons.push(`${label} matches nothing.`); continue; }
    const fail = s.comps.find((c) => !testComp(version, c));
    if (fail) { reasons.push(`${range.sets.length > 1 ? `${label}: ` : ''}${vs} is not ${OP_WORDS[fail.op]} ${cv(fail)}.`); continue; }
    if (version.pre.length && !includePrerelease) {
      const allowed = s.comps.some((c) => c.v.pre.length && c.v.major === version.major && c.v.minor === version.minor && c.v.patch === version.patch);
      if (!allowed) {
        reasons.push(`${range.sets.length > 1 ? `${label}: ` : ''}${vs} is a prerelease. Prereleases only match when the range names a prerelease of the same ${version.major}.${version.minor}.${version.patch} version, for example >=${version.major}.${version.minor}.${version.patch}-0. Turn on Include prereleases to allow it.`);
        continue;
      }
    }
    const parts = s.any ? 'the range matches any version' : s.comps.map((c) => `${OP_WORDS[c.op]} ${cv(c)}`).join(' and ');
    return { ok: true, set: i, reason: `${vs} satisfies it: ${s.any ? parts : `it is ${parts}`}${range.sets.length > 1 ? ` (set ${i + 1} of ${range.sets.length})` : ''}.` };
  }
  return { ok: false, reason: reasons.join(' ') };
}

/** Highest version in the list that satisfies the range. */
export function maxSatisfying(list: SemVer[], range: Range, includePrerelease = false): SemVer | null {
  let best: SemVer | null = null;
  for (const v of list) if (check(v, range, includePrerelease).ok && (!best || compare(v, best) > 0)) best = v;
  return best;
}
