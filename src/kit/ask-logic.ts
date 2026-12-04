/**
 * Ask Helpy, the matching part: turns a plain request ("make this pdf smaller") and any dropped files into the
 * best tools, fully offline. No AI model: words are expanded with everyday synonyms and scored against each
 * tool's name, keywords and summary; dropped files limit the list to tools that can open them.
 */
import type { ClientTool } from '../tools/registry';
import { matchesAccept } from './files';
import { PACKS, type Pack } from '../data/packs';
import { ROLES, type Role } from '../data/roles';

type F = { name: string; type?: string };

const STOP = new Set('a an the my me i to of for in on and or with this that these those it is are be can you please want need help how do does from into some any its what which make get just'.split(' '));

/** Everyday words mapped to the words tools use. */
const SYN: Record<string, string[]> = {
  smaller: ['compress', 'shrink', 'reduce'], small: ['compress', 'shrink'], shrink: ['compress'], reduce: ['compress'], lighter: ['compress'], size: ['compress', 'resize'],
  combine: ['merge', 'join'], join: ['merge'], together: ['merge'], merge: ['combine'],
  cut: ['trim', 'crop', 'split'], shorten: ['trim'], clip: ['trim'],
  change: ['convert'], turn: ['convert'], into: ['convert'], save: ['convert'],
  background: ['remove', 'background'], bg: ['background'],
  words: ['word', 'counter'], count: ['counter'], essay: ['word', 'readability'],
  picture: ['image', 'photo'], pic: ['image', 'photo'], photos: ['photo', 'image'], images: ['image'], image: ['photo'], photo: ['image'],
  pdfs: ['pdf'], videos: ['video'], song: ['audio', 'mp3'], music: ['audio'], voice: ['audio', 'record'],
  tweet: ['thread'], tweets: ['thread'], twitter: ['thread'], x: ['thread'], post: ['thread'], diff: ['compare'], difference: ['compare'], compare: ['diff'],
  typography: ['type', 'scale'], fonts: ['font', 'type'], headings: ['type', 'scale'], duration: ['timecode'], runtime: ['timecode'], clips: ['timecode'], snippet: ['code'],
  spreadsheet: ['csv'], rows: ['csv'], duplicates: ['duplicate', 'csv'], database: ['sql'], insert: ['sql'],
  graph: ['chart'], plot: ['chart'], visualize: ['chart'], fake: ['sample', 'data'], mock: ['sample', 'data'], dummy: ['sample', 'data'], campaign: ['utm'], tracking: ['utm'], ratio: ['aspect'], resolution: ['aspect'],
  password: ['password'], qr: ['qr'], text: ['text'], speech: ['transcribe'], transcript: ['transcribe'],
};

const words = (q: string) => q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9+#.]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter((w) => w && !STOP.has(w));

function expand(q: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const w of words(q)) {
    out.set(w, Math.max(out.get(w) || 0, 1));
    const stem = w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : '';
    if (stem) out.set(stem, Math.max(out.get(stem) || 0, 1));
    for (const s of SYN[w] || []) out.set(s, Math.max(out.get(s) || 0, 0.8));
  }
  return out;
}

function score(t: ClientTool, q: Map<string, number>): number {
  const name = new Set(words(t.n));
  const kw = new Set(t.k.flatMap((k) => words(k)));
  const slug = new Set(t.s.split('-'));
  const desc = new Set(words(t.d));
  let s = 0, hits = 0;
  for (const [w, wt] of q) {
    let best = 0;
    if (name.has(w) || slug.has(w)) best = 3;
    else if (kw.has(w)) best = 2;
    else if (desc.has(w)) best = 0.6;
    if (best) { s += best * wt; hits++; }
  }
  return hits ? s + hits * 0.5 : 0;
}

export function suggest(query: string, tools: ClientTool[], opts: { files?: F[]; priority: string[]; limit?: number }): ClientTool[] {
  const files = opts.files || [];
  const pool = files.length ? tools.filter((t) => t.a && t.a.length && files.every((f) => matchesAccept(f, t.a))) : tools;
  const rank = (t: ClientTool) => { const i = opts.priority.indexOf(t.s); return i < 0 ? 999 : i; };
  // A tool that names this exact type (".heic", "image/heic") beats one that takes any image.
  const exact = (t: ClientTool) => files.length && files.every((f) => (t.a || []).some((a) => !a.endsWith('/*') && matchesAccept(f, [a]))) ? 0 : 1;
  const q = expand(query);
  if (!q.size) return files.length ? [...pool].sort((a, b) => exact(a) - exact(b) || (a.a?.length || 0) - (b.a?.length || 0) || rank(a) - rank(b)).slice(0, opts.limit ?? 4) : [];
  const scored = pool.map((t) => ({ t, s: score(t, q) })).filter((x) => x.s >= 3);
  scored.sort((a, b) => b.s - a.s || exact(a.t) - exact(b.t) || rank(a.t) - rank(b.t) || a.t.n.length - b.t.n.length);
  // Keep only answers close to the best one, so a clear request gets a short, clear list.
  const bar = scored.length ? scored[0].s * 0.6 : 0;
  return scored.filter((x) => x.s >= bar).slice(0, opts.limit ?? 4).map((x) => x.t);
}

/** Words that point at a student pack. */
const PACK_WORDS: Record<string, string[]> = {
  assignment: ['assignment', 'submit', 'submission', 'homework', 'hand'],
  notes: ['notes', 'handout', 'handouts', 'scan', 'scanned'],
  'iphone-notes': ['iphone', 'heic'],
  'form-photo': ['passport', 'application', 'form photo', 'id photo', 'admit'],
  signature: ['signature', 'sign'],
  'project-video': ['project video', 'presentation video'],
  lecture: ['lecture', 'recording', 'class recording'],
};

export function packFor(query: string): Pack | null {
  const q = ` ${words(query).join(' ')} `;
  let best: Pack | null = null, bestN = 0;
  for (const p of PACKS) {
    const n = (PACK_WORDS[p.id] || []).filter((w) => q.includes(` ${w} `)).length;
    if (n > bestN) { best = p; bestN = n; }
  }
  return best;
}

/** Words that say what someone does for a living, so Helpy can hand over that profession's whole toolkit. */
const ROLE_WORDS: Record<string, string[]> = {
  designers: ['designer', 'designers', 'design', 'ux', 'ui', 'illustrator', 'figma'],
  developers: ['developer', 'developers', 'dev', 'programmer', 'engineer', 'coder', 'coding', 'frontend', 'backend'],
  devrel: ['devrel', 'advocate', 'advocacy', 'evangelist', 'demo', 'demos', 'talk', 'conference'],
  filmmakers: ['filmmaker', 'filmmakers', 'film', 'editor', 'videographer', 'footage', 'cinematographer', 'director'],
  creators: ['creator', 'creators', 'influencer', 'youtuber', 'streamer', 'podcaster', 'blogger', 'instagram', 'tiktok', 'youtube'],
  students: ['student', 'students', 'college', 'university', 'school', 'homework', 'exam'],
};

/** The profession a request names, if any. "I am a designer" or "tools for filmmakers" both count. */
export function roleFor(query: string): Role | null {
  const q = new Set(query.toLowerCase().split(/[^a-z]+/).filter(Boolean));
  let best: Role | null = null, bestN = 0;
  for (const r of ROLES) {
    const n = (ROLE_WORDS[r.id] || []).filter((w) => q.has(w)).length;
    if (n > bestN) { best = r; bestN = n; }
  }
  return best;
}

/** True when the request is about the profession itself ("I am a designer", "tools for students"), not one job. */
export function asksForToolkit(query: string): boolean {
  return /\b(i am|i'm|im|as a|for (a |an )?|tools for|toolkit|what can i use|what do you have)\b/i.test(query);
}
