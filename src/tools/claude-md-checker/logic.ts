/** CLAUDE.md and AGENTS.md linter. Heuristics only, each finding explained. No DOM. */

export type Severity = 'problem' | 'warn' | 'info';
export interface Finding { id: string; severity: Severity; title: string; detail: string; lines?: number[]; items?: string[] }
export interface LintResult {
  stats: { lines: number; words: number; chars: number; tokens: number; headings: number; rules: number };
  findings: Finding[];
  paths: string[];
}

export const LIMITS = { lines: 300, tokens: 5000, lineChars: 400, sectionLines: 80 };

const STOP = new Set(('a an the and or of to in on for with by at from as is are be it this that these those you your we our they them their ' +
  'when if then than so do does not no never always must should can will any all each every use using only also just like into via about ' +
  'please make sure dont don t avoid prefer instead keep run').split(' '));

/** Lines outside fenced code blocks, with their 1-based numbers. */
function proseLines(text: string): { n: number; text: string; inCode: boolean }[] {
  let inCode = false;
  return text.split('\n').map((t, i) => {
    const fence = /^\s*(```|~~~)/.test(t);
    const row = { n: i + 1, text: t, inCode: inCode || fence };
    if (fence) inCode = !inCode;
    return row;
  });
}

export function normalise(s: string): string {
  return s.toLowerCase().replace(/[`*_~>#]/g, '').replace(/^\s*(?:[-+*]|\d+[.)])\s+/, '').replace(/[^\p{L}\p{N}\s/.-]/gu, ' ')
    .replace(/[.\s]+$/, '').replace(/\s+/g, ' ').trim();
}

const words = (s: string) => normalise(s).split(' ').map((w) => w.replace(/^[./-]+|[./-]+$/g, '')).filter((w) => w.length > 1 && !STOP.has(w));

const NEG = /\b(never|don'?t|do not|must not|mustn'?t|avoid|no longer|stop|should not|shouldn'?t|not allowed)\b/i;
const POS = /\b(always|must|do|use|prefer|require|should|make sure|ensure)\b/i;

export const VAGUE: [RegExp, string][] = [
  [/\bbe careful\b/i, 'be careful'], [/\bas (?:needed|appropriate)\b/i, 'as needed'], [/\bif (?:appropriate|necessary|needed)\b/i, 'if appropriate'],
  [/\bwhen(?:ever)? (?:necessary|possible|appropriate)\b/i, 'when necessary'], [/\bwhere (?:possible|appropriate)\b/i, 'where possible'],
  [/\bbest practices?\b/i, 'best practices'], [/\bclean code\b/i, 'clean code'], [/\bgood code\b/i, 'good code'], [/\bhigh[- ]quality\b/i, 'high quality'],
  [/\bproperly\b/i, 'properly'], [/\bappropriately\b/i, 'appropriately'], [/\bcommon sense\b/i, 'common sense'], [/\btry to\b/i, 'try to'],
  [/\betc\.?(?=\s|$|\))/i, 'etc'], [/\band so on\b/i, 'and so on'], [/\bthink (?:carefully|hard)\b/i, 'think carefully'], [/\breasonable\b/i, 'reasonable'],
  [/\bif it makes sense\b/i, 'if it makes sense'], [/\bkeep it simple\b/i, 'keep it simple'],
];

const SECRET = /\b(sk-[A-Za-z0-9_-]{20,}|sk-ant-[A-Za-z0-9_-]{10,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,})|-----BEGIN [A-Z ]*PRIVATE KEY-----/;

export const estimateTokens = (s: string) => Math.ceil(s.length / 4);

/** Paths a reader would expect to exist: markdown links, @imports and `backticked/paths.ext`. */
export function referencedPaths(text: string): string[] {
  const out = new Set<string>();
  for (const row of proseLines(text)) {
    if (row.inCode) continue;
    for (const m of row.text.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      const p = m[1].split('#')[0];
      if (p && !/^[a-z][a-z0-9+.-]*:/i.test(p)) out.add(decodeURI(p));
    }
    for (const m of row.text.matchAll(/(?:^|\s)@((?:~\/|\.{1,2}\/|\/)?[\w.-]+(?:\/[\w.@-]+)*\.[A-Za-z0-9]+|(?:~\/|\.{1,2}\/)[\w./-]+)/g)) out.add(m[1]);
    for (const m of row.text.matchAll(/`([^`\s]+)`/g)) {
      const p = m[1];
      if (/^(?:\.{0,2}\/|~\/)?[\w.-]+(?:\/[\w.-]+)+\/?$/.test(p) && !/^https?:/.test(p) && !/^\d/.test(p)) out.add(p);
      else if (/^[\w-]+\.(?:md|json|ya?ml|toml|ts|tsx|js|mjs|py|sh|txt|env\.example)$/.test(p)) out.add(p);
    }
  }
  return [...out];
}

interface Rule { n: number; raw: string; norm: string; words: string[]; neg: boolean; pos: boolean }

export function lint(text: string): LintResult {
  const rows = proseLines(text);
  const findings: Finding[] = [];
  const nonEmpty = text.trim();
  const lineCount = text ? text.split('\n').length : 0;
  const headings = rows.filter((r) => !r.inCode && /^#{1,6}\s+\S/.test(r.text));
  const tokens = estimateTokens(text);
  const rules: Rule[] = [];
  for (const r of rows) {
    if (r.inCode || !r.text.trim() || /^#{1,6}\s/.test(r.text) || /^\s*[|>]/.test(r.text)) continue;
    // One rule per list item; prose lines are split into sentences.
    const parts = /^\s*(?:[-+*]|\d+[.)])\s+/.test(r.text) ? [r.text] : r.text.split(/(?<=[.!?])\s+(?=[A-Z])/);
    for (const raw of parts) {
      const norm = normalise(raw);
      if (norm.length < 8) continue;
      rules.push({ n: r.n, raw: raw.trim(), norm, words: words(raw), neg: NEG.test(raw), pos: POS.test(raw) });
    }
  }
  const stats = { lines: lineCount, words: nonEmpty ? nonEmpty.split(/\s+/).length : 0, chars: text.length, tokens, headings: headings.length, rules: rules.length };
  if (!nonEmpty) {
    findings.push({ id: 'empty', severity: 'problem', title: 'The file is empty', detail: 'An empty file gives the agent nothing. Start with how to build, test and run the project, and the rules that are not obvious from the code.' });
    return { stats, findings, paths: [] };
  }

  // Size.
  if (lineCount > LIMITS.lines || tokens > LIMITS.tokens) {
    findings.push({ id: 'long', severity: 'warn', title: `Long file: ${lineCount} lines, about ${tokens.toLocaleString('en-US')} tokens`,
      detail: `The agent reads this file at the start of every session, so every line costs context each time. HelpyTools flags files over ${LIMITS.lines} lines or about ${LIMITS.tokens.toLocaleString('en-US')} tokens. Move detail into separate files and link to them, and cut rules the code or linter already enforces.` });
  }

  // Structure.
  if (!headings.length && lineCount > 30) findings.push({ id: 'no-headings', severity: 'warn', title: 'No headings', detail: 'Headings like Commands, Code style and Testing make the file easier to scan and keep related rules together.' });
  const h1 = headings.filter((r) => /^#\s/.test(r.text));
  if (h1.length > 1) findings.push({ id: 'many-h1', severity: 'info', title: `${h1.length} top-level headings`, detail: 'Usually one # title is enough, with ## sections under it.', lines: h1.map((r) => r.n) });
  const skips: number[] = [];
  const empties: number[] = [];
  for (let i = 0; i < headings.length; i++) {
    const lvl = headings[i].text.match(/^#+/)![0].length;
    const prev = i ? headings[i - 1].text.match(/^#+/)![0].length : 0;
    if (prev && lvl > prev + 1) skips.push(headings[i].n);
    const next = headings[i + 1];
    const nextLvl = next ? next.text.match(/^#+/)![0].length : 0;
    const between = rows.slice(headings[i].n, next ? next.n - 1 : rows.length).some((r) => r.text.trim());
    if (!between && (!next || nextLvl <= lvl)) empties.push(headings[i].n);
    const sectionEnd = next ? next.n - 1 : rows.length;
    if (sectionEnd - headings[i].n > LIMITS.sectionLines && (!next || nextLvl <= lvl)) {
      findings.push({ id: `big-section-${headings[i].n}`, severity: 'info', title: `Long section: ${headings[i].text.replace(/^#+\s*/, '')}`, detail: `This section runs ${sectionEnd - headings[i].n} lines without a subheading. Splitting it helps both people and the agent find the rule that matters.`, lines: [headings[i].n] });
    }
  }
  if (skips.length) findings.push({ id: 'skip', severity: 'info', title: 'Heading levels skip', detail: 'A heading jumps more than one level (for example ## straight to ####). Keep levels in order so the outline makes sense.', lines: skips });
  if (empties.length) findings.push({ id: 'empty-section', severity: 'warn', title: 'Empty sections', detail: 'These headings have nothing under them. Fill them in or remove them.', lines: empties });
  const fences = rows.filter((r) => /^\s*(```|~~~)/.test(r.text)).length;
  if (fences % 2) findings.push({ id: 'fence', severity: 'warn', title: 'A code block is never closed', detail: 'There is an odd number of ``` fences, so everything after the last one reads as code.' });

  // Long lines.
  const longLines = rows.filter((r) => !r.inCode && r.text.length > LIMITS.lineChars);
  if (longLines.length) findings.push({ id: 'long-lines', severity: 'warn', title: `${longLines.length} very long ${longLines.length === 1 ? 'line' : 'lines'}`, detail: `Lines over ${LIMITS.lineChars} characters usually pack several rules together. One rule per line or bullet is easier to follow and to update.`, lines: longLines.map((r) => r.n) });

  // Duplicates.
  const seen = new Map<string, Rule>();
  const dupes: Rule[][] = [];
  for (const r of rules) {
    if (r.norm.length < 12) continue;
    const first = seen.get(r.norm);
    if (first) { const g = dupes.find((d) => d[0] === first); if (g) g.push(r); else dupes.push([first, r]); }
    else seen.set(r.norm, r);
  }
  for (const g of dupes) findings.push({ id: `dup-${g[0].n}`, severity: 'warn', title: 'Duplicated rule', detail: 'The same rule appears more than once. Keep one copy so they cannot drift apart.', lines: g.map((r) => r.n), items: [g[0].raw] });
  const near: [Rule, Rule][] = [];
  const uniq = [...seen.values()].filter((r) => r.words.length >= 5);
  for (let i = 0; i < uniq.length && near.length < 10; i++) {
    for (let j = i + 1; j < uniq.length; j++) {
      if (jaccard(uniq[i].words, uniq[j].words) >= 0.8 && uniq[i].neg === uniq[j].neg) { near.push([uniq[i], uniq[j]]); break; }
    }
  }
  for (const [a, b] of near) findings.push({ id: `near-${a.n}-${b.n}`, severity: 'info', title: 'Nearly the same rule twice', detail: 'These two rules say almost the same thing. Merge them into one.', lines: [a.n, b.n], items: [a.raw, b.raw] });

  // Contradictions: a "never/avoid" rule and an "always/use" rule about the same words.
  const contra: [Rule, Rule][] = [];
  const negs = rules.filter((r) => r.neg), poss = rules.filter((r) => r.pos && !r.neg);
  for (const a of poss) for (const b of negs) {
    if (contra.length >= 10) break;
    const shared = a.words.filter((w) => b.words.includes(w));
    const uniqShared = new Set(shared).size;
    const small = a.words.length <= b.words.length ? a.words : b.words;
    if (uniqShared >= 2 && (small.every((w) => shared.includes(w)) || jaccard(a.words, b.words) >= 0.6)) contra.push([a, b]);
  }
  for (const [a, b] of contra) findings.push({ id: `contra-${a.n}-${b.n}`, severity: 'warn', title: 'These rules may contradict', detail: 'One says to do something and the other says not to, about the same thing. If both are right in different situations, say when each applies.', lines: [a.n, b.n].sort((x, y) => x - y), items: [a.raw, b.raw] });

  // Vague rules.
  const vague: { n: number; phrase: string; raw: string }[] = [];
  for (const r of rules) for (const [re, phrase] of VAGUE) if (re.test(r.raw)) { vague.push({ n: r.n, phrase, raw: r.raw }); break; }
  if (vague.length) findings.push({ id: 'vague', severity: 'info', title: `${vague.length} vague ${vague.length === 1 ? 'rule' : 'rules'}`, detail: 'Words like "as needed", "properly" or "best practices" leave the agent to guess. Name the command, file, limit or example you mean instead.', lines: vague.map((v) => v.n), items: vague.slice(0, 8).map((v) => `"${v.phrase}": ${v.raw}`) });

  // Shouting.
  const shouts = (text.match(/\b(IMPORTANT|CRITICAL|MUST|NEVER|ALWAYS)\b/g) || []).length;
  if (shouts > 10) findings.push({ id: 'shouting', severity: 'info', title: `${shouts} capitalised IMPORTANT, MUST, NEVER or ALWAYS`, detail: 'When everything is marked important, nothing stands out. Keep the capitals for the few rules that really matter.' });

  // Personal paths and secrets.
  const personal = rows.filter((r) => /\/Users\/[^/\s]+\/|\/home\/[^/\s]+\/|C:\\Users\\/.test(r.text));
  if (personal.length) findings.push({ id: 'personal-paths', severity: 'warn', title: 'Paths from one person\'s computer', detail: 'Paths like /Users/name/ only work on that computer. In a file the team shares, use paths relative to the project.', lines: personal.map((r) => r.n) });
  const secrets = rows.filter((r) => SECRET.test(r.text));
  if (secrets.length) findings.push({ id: 'secret', severity: 'problem', title: 'Something that looks like a secret', detail: 'A key or token in this file is read by the agent every session and often committed to git. Remove it, rotate it, and point to an environment variable instead.', lines: secrets.map((r) => r.n) });

  // Leftovers.
  const todos = rows.filter((r) => !r.inCode && /\b(TODO|FIXME|TBD|XXX)\b/.test(r.text));
  if (todos.length) findings.push({ id: 'todo', severity: 'info', title: 'Unfinished notes', detail: 'TODO or FIXME notes in instructions can confuse the agent about what is current.', lines: todos.map((r) => r.n) });

  const paths = referencedPaths(text);
  if (paths.length) findings.push({ id: 'paths', severity: 'info', title: `${paths.length} referenced ${paths.length === 1 ? 'file' : 'files'} to check`, detail: 'The file points to these paths. If one was moved or deleted, the agent follows a dead end. The command below lists any that are missing; run it in the project folder.', items: paths });

  const order: Record<Severity, number> = { problem: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity] || (a.lines?.[0] ?? 0) - (b.lines?.[0] ?? 0));
  return { stats, findings, paths };
}

function jaccard(a: string[], b: string[]): number {
  const A = new Set(a), B = new Set(b);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter || 1);
}

/** A shell loop that prints the referenced paths that do not exist. */
export function missingCheckCommand(paths: string[]): string {
  const q = paths.map((p) => {
    const home = p.startsWith('~/') ? `"$HOME/${p.slice(2).replace(/"/g, '\\"')}"` : `"${p.replace(/"/g, '\\"')}"`;
    return home;
  });
  return `for f in ${q.join(' ')}; do [ -e "$f" ] || echo "missing: $f"; done`;
}
