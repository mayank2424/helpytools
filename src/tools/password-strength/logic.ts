/**
 * Honest password strength: find the patterns an attacker would try first (common passwords, words, keyboard walks,
 * sequences, repeats, dates), then pick the cheapest way to cover the whole password with those patterns and
 * brute force. The approach follows zxcvbn (Wheeler, USENIX Security 2016), simplified. Everything is in log10
 * guesses so long passwords never overflow.
 */

export interface Match {
  i: number; j: number; // inclusive character range
  kind: 'common' | 'word' | 'keyboard' | 'sequence' | 'repeat' | 'date' | 'year' | 'brute';
  token: string;
  log10: number; // log10 of guesses for this part
  note: string;
}

export interface Lists { common: Map<string, number>; words?: Map<string, number> }

export const MAX_LEN = 128;
const LOG2_10 = Math.log2(10);

/* Character pool for brute force, from the classes present in the whole password. */
export function poolSize(pw: string): number {
  let n = 0;
  if (/[a-z]/.test(pw)) n += 26;
  if (/[A-Z]/.test(pw)) n += 26;
  if (/[0-9]/.test(pw)) n += 10;
  if (/[\x20-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/.test(pw)) n += 33;
  if (/[^\x20-\x7e]/.test(pw)) n += 100;
  return Math.max(n, 10);
}

const log10 = (x: number) => Math.log10(Math.max(1, x));
function nCk(n: number, k: number) { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; }

/** Extra guesses for capital letters: none for all lowercase, x2 for a first capital or all caps, else the combinations. */
function caseLog10(token: string): number {
  if (!/[A-Z]/.test(token) || token.toLowerCase() === token) return 0;
  if (/^[A-Z][^A-Z]+$/.test(token) || /^[^a-z]+$/.test(token) || /^[^A-Z]+[A-Z]$/.test(token)) return Math.log10(2);
  const U = (token.match(/[A-Z]/g) || []).length, L = (token.match(/[a-z]/g) || []).length;
  let s = 0; for (let k = 1; k <= Math.min(U, L); k++) s += nCk(U + L, k);
  return log10(s);
}

const LEET: Record<string, string[]> = { '4': ['a'], '@': ['a'], '8': ['b'], '(': ['c'], '3': ['e'], '6': ['g'], '9': ['g'], '1': ['i', 'l'], '!': ['i', 'l'], '|': ['i', 'l'], '0': ['o'], '$': ['s'], '5': ['s'], '7': ['t'], '+': ['t'], '2': ['z'] };

/** Every plain spelling of a token with common symbol swaps undone (at most 16 variants). */
export function unLeet(token: string): { word: string; swaps: number }[] {
  let out = [{ word: '', swaps: 0 }];
  for (const ch of token.toLowerCase()) {
    const subs = LEET[ch];
    if (!subs) { out = out.map((o) => ({ word: o.word + ch, swaps: o.swaps })); continue; }
    const next: { word: string; swaps: number }[] = [];
    for (const o of out) { next.push({ word: o.word + ch, swaps: o.swaps }); for (const s of subs) next.push({ word: o.word + s, swaps: o.swaps + 1 }); }
    out = next.slice(0, 16);
  }
  return out;
}

function dictionaryMatches(pw: string, lists: Lists): Match[] {
  const out: Match[] = [];
  const n = pw.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < Math.min(n, i + 40); j++) {
      const token = pw.slice(i, j + 1);
      const lower = token.toLowerCase();
      const cap = caseLog10(token);
      const consider = (word: string, extra: number, how: string) => {
        const r = lists.common.get(word);
        if (r !== undefined) out.push({ i, j, kind: 'common', token, log10: log10(r) + cap + extra, note: `"${token}" is number ${r.toLocaleString('en-US')} on a list of the 10,000 most common passwords${how}.` });
        const w = lists.words?.get(word);
        if (w !== undefined && word.length >= 4) out.push({ i, j, kind: 'word', token, log10: log10(w) + cap + extra, note: `"${token}" is an English word from the EFF word list${how}.` });
      };
      consider(lower, 0, '');
      const rev = [...lower].reverse().join('');
      if (rev !== lower) consider(rev, Math.log10(2), ' (reversed)');
      if (/[^a-z]/.test(lower)) {
        for (const v of unLeet(token)) if (v.swaps > 0 && v.word !== lower) consider(v.word, log10(2 ** v.swaps + 1), ` (as ${v.word}, with symbols swapped for letters)`);
      }
    }
  }
  return out;
}

/* Keyboard walks on a US QWERTY layout. Rows are slanted: a key's upper neighbours are (x, y-1) and (x+1, y-1). */
const ROWS = ['1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./'];
const SHIFT_ROWS = ['!@#$%^&*()_+', 'QWERTYUIOP{}|', 'ASDFGHJKL:"', 'ZXCVBNM<>?'];
const POS = new Map<string, [number, number, boolean]>();
ROWS.forEach((r, y) => [...r].forEach((c, x) => POS.set(c, [x, y, false])));
SHIFT_ROWS.forEach((r, y) => [...r].forEach((c, x) => POS.set(c, [x, y, true])));
const DIRS: [number, number][] = [[-1, 0], [0, -1], [1, -1], [1, 0], [0, 1], [-1, 1]];
const keyAt = (x: number, y: number) => (y >= 0 && y < ROWS.length && x >= 0 && x < ROWS[y].length ? ROWS[y][x] : null);
/** Direction index from a to b, or -1 when they are not neighbours. Shift does not matter. */
function dirOf(a: string, b: string): number {
  const pa = POS.get(a), pb = POS.get(b);
  if (!pa || !pb) return -1;
  return DIRS.findIndex(([dx, dy]) => pa[0] + dx === pb[0] && pa[1] + dy === pb[1]);
}
const KEYS = ROWS.join('').length;
const AVG_DEGREE = [...ROWS.join('')].reduce((s, c) => { const [x, y] = POS.get(c)!; return s + DIRS.filter(([dx, dy]) => keyAt(x + dx, y + dy)).length; }, 0) / KEYS;

export function keyboardGuessesLog10(len: number, turns: number, shifted: number): number {
  let g = 0;
  for (let i = 2; i <= len; i++) for (let t = 1; t <= Math.min(turns, i - 1); t++) g += nCk(i - 1, t - 1) * KEYS * 2 * AVG_DEGREE ** t;
  let s = log10(g);
  if (shifted > 0) {
    const un = len - shifted;
    if (un === 0) s += Math.log10(2);
    else { let v = 0; for (let k = 1; k <= Math.min(shifted, un); k++) v += nCk(len, k); s += log10(v); }
  }
  return s;
}

function keyboardMatches(pw: string): Match[] {
  const out: Match[] = [];
  let i = 0;
  while (i < pw.length - 1) {
    let j = i, turns = 0, last = -1;
    while (j + 1 < pw.length) {
      const d = dirOf(pw[j], pw[j + 1]);
      if (d < 0) break;
      if (d !== last) { turns++; last = d; }
      j++;
    }
    if (j - i + 1 >= 4) {
      const token = pw.slice(i, j + 1);
      const shifted = [...token].filter((c) => POS.get(c)?.[2]).length;
      out.push({ i, j, kind: 'keyboard', token, log10: keyboardGuessesLog10(token.length, turns, shifted), note: `"${token}" is a walk along neighbouring keys on the keyboard.` });
      i = j;
    } else i++;
  }
  return out;
}

function sequenceMatches(pw: string): Match[] {
  const out: Match[] = [];
  const cls = (c: string) => (/[a-z]/.test(c) ? 'l' : /[A-Z]/.test(c) ? 'u' : /[0-9]/.test(c) ? 'd' : '');
  let i = 0;
  while (i < pw.length - 2) {
    const c0 = cls(pw[i]);
    const delta = pw.charCodeAt(i + 1) - pw.charCodeAt(i);
    if (!c0 || cls(pw[i + 1]) !== c0 || Math.abs(delta) !== 1) { i++; continue; }
    let j = i + 1;
    while (j + 1 < pw.length && cls(pw[j + 1]) === c0 && pw.charCodeAt(j + 1) - pw.charCodeAt(j) === delta) j++;
    if (j - i + 1 >= 3) {
      const token = pw.slice(i, j + 1);
      const base = /[aAzZ019]/.test(token[0]) ? 4 : c0 === 'd' ? 10 : 26;
      out.push({ i, j, kind: 'sequence', token, log10: log10(base * token.length * (delta < 0 ? 2 : 1)), note: `"${token}" is a simple ${delta > 0 ? 'ascending' : 'descending'} sequence.` });
      i = j + 1;
    } else i++;
  }
  return out;
}

function repeatMatches(pw: string, lists: Lists, year: number): Match[] {
  const out: Match[] = [];
  const re = /(.+?)\1+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(pw))) {
    const base = m[1];
    const count = m[0].length / base.length;
    const baseLog = estimate(base, lists, year, false).log10;
    out.push({ i: m.index, j: m.index + m[0].length - 1, kind: 'repeat', token: m[0], log10: baseLog + Math.log10(count), note: `"${m[0]}" repeats "${base}" ${count} times.` });
  }
  return out;
}

function validDate(d: number, mo: number) { return d >= 1 && d <= 31 && mo >= 1 && mo <= 12; }
function fullYear(y: number, digits: number) { return digits === 2 ? (y > 50 ? 1900 + y : 2000 + y) : y; }

function dateMatches(pw: string, refYear: number): Match[] {
  const out: Match[] = [];
  const yearSpace = (y: number) => Math.max(Math.abs(y - refYear), 20);
  // Years on their own.
  for (const m of pw.matchAll(/(?:19|20)\d\d/g)) {
    const y = Number(m[0]);
    out.push({ i: m.index!, j: m.index! + 3, kind: 'year', token: m[0], log10: log10(yearSpace(y)), note: `"${m[0]}" looks like a year.` });
  }
  // Dates with separators: 1/2/1990, 01-02-90, 1990.02.01.
  for (const m of pw.matchAll(/(\d{1,4})([\s/\\._-])(\d{1,2})\2(\d{1,4})/g)) {
    const [a, , b, c] = [m[1], m[2], m[3], m[4]];
    const ok = (a.length === 4 && validDate(Number(c), Number(b))) || ((c.length === 4 || c.length === 2) && (validDate(Number(a), Number(b)) || validDate(Number(b), Number(a))));
    if (!ok) continue;
    const y = a.length === 4 ? Number(a) : fullYear(Number(c), c.length);
    out.push({ i: m.index!, j: m.index! + m[0].length - 1, kind: 'date', token: m[0], log10: log10(yearSpace(y) * 365 * 4), note: `"${m[0]}" looks like a date.` });
  }
  // Dates without separators: 4 to 8 digits.
  for (let i = 0; i < pw.length; i++) {
    for (const len of [8, 6, 5, 4]) {
      const t = pw.slice(i, i + len);
      if (t.length !== len || !/^\d+$/.test(t)) continue;
      const splits: [number, number, number][] = [];
      if (len === 8) splits.push([Number(t.slice(0, 2)), Number(t.slice(2, 4)), Number(t.slice(4))], [Number(t.slice(2, 4)), Number(t.slice(0, 2)), Number(t.slice(4))], [Number(t.slice(6)), Number(t.slice(4, 6)), Number(t.slice(0, 4))]);
      if (len === 6) splits.push([Number(t.slice(0, 2)), Number(t.slice(2, 4)), fullYear(Number(t.slice(4)), 2)], [Number(t.slice(2, 4)), Number(t.slice(0, 2)), fullYear(Number(t.slice(4)), 2)]);
      if (len === 5) splits.push([Number(t.slice(0, 1)), Number(t.slice(1, 3)), fullYear(Number(t.slice(3)), 2)], [Number(t.slice(0, 2)), Number(t.slice(2, 3)), fullYear(Number(t.slice(3)), 2)]);
      if (len === 4) splits.push([Number(t.slice(0, 1)), Number(t.slice(1, 2)), fullYear(Number(t.slice(2)), 2)]);
      const hit = splits.find(([d, mo, y]) => validDate(d, mo) && y >= 1900 && y <= 2099);
      if (hit) out.push({ i, j: i + len - 1, kind: 'date', token: t, log10: log10(yearSpace(hit[2]) * 365), note: `"${t}" looks like a date.` });
    }
  }
  return out;
}

export interface Estimate { log10: number; bits: number; parts: Match[]; pool: number }

/** Cheapest cover of the password by patterns and brute force: guesses = n! x product of the parts' guesses. */
export function estimate(pw: string, lists: Lists, refYear = new Date().getFullYear(), withRepeats = true): Estimate {
  pw = pw.slice(0, MAX_LEN);
  const n = pw.length;
  const pool = poolSize(pw);
  if (!n) return { log10: 0, bits: 0, parts: [], pool };
  const matches = [...dictionaryMatches(pw, lists), ...keyboardMatches(pw), ...sequenceMatches(pw), ...dateMatches(pw, refYear), ...(withRepeats ? repeatMatches(pw, lists, refYear) : [])];
  const byEnd: Match[][] = Array.from({ length: n }, () => []);
  for (const m of matches) byEnd[m.j].push(m);
  // best[k][c]: cheapest log10 product covering the first k characters with c parts.
  const best: Map<number, { cost: number; parts: Match[] }>[] = Array.from({ length: n + 1 }, () => new Map());
  best[0].set(0, { cost: 0, parts: [] });
  const lp = Math.log10(pool);
  for (let k = 1; k <= n; k++) {
    const consider = (from: number, m: Match) => {
      for (const [c, prev] of best[from]) {
        const cost = prev.cost + m.log10;
        const cur = best[k].get(c + 1);
        if (!cur || cost < cur.cost) best[k].set(c + 1, { cost, parts: [...prev.parts, m] });
      }
    };
    for (const m of byEnd[k - 1]) consider(m.i, m);
    for (let from = 0; from < k; from++) {
      // Merge brute force runs with a brute force part just before them, so runs are not split for free.
      const token = pw.slice(from, k);
      consider(from, { i: from, j: k - 1, kind: 'brute', token, log10: Math.max(token.length * lp, 1), note: '' });
    }
    // Keep only the best few part counts per position.
    if (best[k].size > 6) {
      const keep = [...best[k].entries()].sort((a, b) => a[1].cost + lf(a[0]) - (b[1].cost + lf(b[0]))).slice(0, 6);
      best[k] = new Map(keep);
    }
  }
  let top = { log10: Infinity, parts: [] as Match[] };
  for (const [c, v] of best[n]) {
    const total = v.cost + lf(c);
    if (total < top.log10) top = { log10: total, parts: v.parts };
  }
  // Join neighbouring brute force parts for display.
  const parts: Match[] = [];
  for (const p of top.parts) {
    const last = parts[parts.length - 1];
    if (p.kind === 'brute' && last?.kind === 'brute') parts[parts.length - 1] = { ...last, j: p.j, token: last.token + p.token, log10: (last.token.length + p.token.length) * lp };
    else parts.push(p);
  }
  const l = Math.max(top.log10, 0);
  return { log10: l, bits: l * LOG2_10, parts, pool };
}

/** log10(n!) */
function lf(n: number) { let s = 0; for (let i = 2; i <= n; i++) s += Math.log10(i); return s; }

/** Score 0 to 4 with zxcvbn's thresholds on guesses: 10^3, 10^6, 10^8, 10^10. */
export function score(log10Guesses: number): 0 | 1 | 2 | 3 | 4 {
  if (log10Guesses < 3) return 0;
  if (log10Guesses < 6) return 1;
  if (log10Guesses < 8) return 2;
  if (log10Guesses < 10) return 3;
  return 4;
}
export const SCORE_LABEL = ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'] as const;

/** Attack speeds in guesses per second (the scenarios zxcvbn reports). */
export const SCENARIOS = [
  { id: 'online-throttled', label: 'Online, rate limited', detail: 'A website that limits login attempts: 100 guesses per hour.', rate: 100 / 3600 },
  { id: 'online', label: 'Online, no rate limit', detail: 'A website with no limit: 10 guesses per second.', rate: 10 },
  { id: 'offline-slow', label: 'Offline, slow hash', detail: 'A stolen database hashed with bcrypt, scrypt or Argon2: 10,000 guesses per second.', rate: 1e4 },
  { id: 'offline-fast', label: 'Offline, fast hash', detail: 'A stolen database hashed with plain MD5 or SHA-1, many graphics cards: 10 billion guesses per second.', rate: 1e10 },
] as const;

/** Human time for a number of seconds given as log10. */
export function humanTime(log10Seconds: number): string {
  if (log10Seconds < 0) return 'less than a second';
  const s = 10 ** log10Seconds;
  const units: [number, string][] = [[1, 'second'], [60, 'minute'], [3600, 'hour'], [86400, 'day'], [86400 * 30.44, 'month'], [86400 * 365.25, 'year']];
  if (s >= 86400 * 365.25 * 1000) return log10Seconds > 30 ? 'far longer than the age of the universe' : 'more than 1,000 years';
  let pick = units[0];
  for (const u of units) if (s >= u[0]) pick = u;
  const v = Math.round(s / pick[0]);
  return `about ${v.toLocaleString('en-US')} ${pick[1]}${v === 1 ? '' : 's'}`;
}

/** Expected (half the guesses) and worst case (all guesses) times per scenario. */
export function crackTimes(log10Guesses: number) {
  return SCENARIOS.map((s) => ({
    ...s,
    expected: humanTime(log10Guesses - Math.log10(2) - Math.log10(s.rate)),
    worst: humanTime(log10Guesses - Math.log10(s.rate)),
  }));
}

export function advice(pw: string, e: Estimate): string[] {
  const tips: string[] = [];
  const kinds = new Set(e.parts.map((p) => p.kind));
  if (kinds.has('common')) tips.push('Avoid passwords from leak lists, even with capitals or symbol swaps: attackers try those first.');
  if (kinds.has('keyboard')) tips.push('Keyboard patterns like qwerty or 1qaz are in every cracking dictionary.');
  if (kinds.has('date') || kinds.has('year')) tips.push('Dates and years are easy to guess, especially birthdays and recent years.');
  if (kinds.has('repeat') || kinds.has('sequence')) tips.push('Repeats and sequences (aaa, abc, 123) add almost nothing.');
  if (pw.length < 12) tips.push('Make it longer. Length helps more than swapping letters for symbols.');
  if (score(e.log10) < 3) tips.push('A passphrase of five or more random words, or a password manager, gives you strength you can rely on.');
  return tips;
}

export function buildLists(common: string[], words?: string[]): Lists {
  const c = new Map<string, number>();
  common.forEach((w, i) => { if (!c.has(w)) c.set(w, i + 1); });
  const lists: Lists = { common: c };
  if (words) {
    // The passphrase list has no frequency order, so every word costs the size of the list.
    const m = new Map<string, number>();
    for (const w of words) if (/^[a-z]+$/.test(w)) m.set(w, words.length);
    lists.words = m;
  }
  return lists;
}
