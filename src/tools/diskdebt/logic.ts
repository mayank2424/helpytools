/** diskdebt: strict reader for `diskdebt --json` summaries and share links. No DOM. */
import type { StatementData } from '../../kit/types';

/** Flip to true once the CLI is published on npm, the Homebrew tap and the install script. */
export const DISKDEBT_PUBLISHED = false;

export const ECOSYSTEMS = [
  { id: 'javascript', code: 'js', name: 'JavaScript' },
  { id: 'xcode', code: 'xc', name: 'Xcode' },
  { id: 'ai-models', code: 'ai', name: 'Local AI models' },
  { id: 'python', code: 'py', name: 'Python' },
  { id: 'docker', code: 'dk', name: 'Docker' },
  { id: 'homebrew', code: 'hb', name: 'Homebrew' },
  { id: 'rust', code: 'rs', name: 'Rust' },
  { id: 'go', code: 'go', name: 'Go' },
  { id: 'java', code: 'jv', name: 'Java' },
  { id: 'ruby', code: 'rb', name: 'Ruby' },
  { id: 'other', code: 'ot', name: 'Other' },
] as const;

export type EcosystemId = (typeof ECOSYSTEMS)[number]['id'];
const BY_ID = new Map<string, (typeof ECOSYSTEMS)[number]>(ECOSYSTEMS.map((e) => [e.id, e]));
const BY_CODE = new Map<string, (typeof ECOSYSTEMS)[number]>(ECOSYSTEMS.map((e) => [e.code, e]));
export const ecosystemName = (id: string) => BY_ID.get(id)?.name || id;

export interface Ecosystem { id: EcosystemId; safeBytes: number; reviewBytes: number }
export interface Summary {
  headlineBytes: number;
  safeBytes: number;
  reviewBytes: number;
  diskTotalBytes: number;
  ecosystems: Ecosystem[];
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const MB = 1_000_000;
const GB = 1_000_000_000;
/** Share links cap at 99,999.9 GB (999,999 tenths). */
export const MAX_TENTHS = 999_999;

const isBytes = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** GB with one decimal, base 1000 like Finder: 12345678901 -> "12.3 GB". */
export function gb(bytes: number): string {
  const v = bytes / GB;
  return `${v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} GB`;
}

/**
 * Validate a pasted `diskdebt --json` document. Only `version` and `summary` are read; `report` (which may
 * hold paths) is never looked at or returned.
 */
export function parseDiskdebtJson(text: string): Parsed<Summary> {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: 'Paste the output of diskdebt --json first.' };
  if (!trimmed.startsWith('{')) return { ok: false, error: 'This is not diskdebt JSON. Run diskdebt --json and paste everything it prints, starting with {.' };
  let doc: unknown;
  try { doc = JSON.parse(trimmed); } catch {
    return { ok: false, error: 'This JSON is incomplete or broken. Copy the whole output of diskdebt --json, from the first { to the last }.' };
  }
  if (!isObj(doc)) return { ok: false, error: 'This is not diskdebt JSON: expected an object with version and summary.' };
  if (!('version' in doc)) return { ok: false, error: 'This JSON has no "version", so it is not diskdebt output.' };
  if (doc.version !== 1) return { ok: false, error: `This page reads diskdebt JSON version 1, but this file says version ${JSON.stringify(doc.version)}. Update the page or the tool.` };
  const s = doc.summary;
  if (!isObj(s)) return { ok: false, error: 'This JSON has no "summary" block.' };
  for (const k of ['headlineBytes', 'safeBytes', 'reviewBytes', 'diskTotalBytes'] as const) {
    if (!(k in s)) return { ok: false, error: `The summary is missing "${k}".` };
    if (!isBytes(s[k])) return { ok: false, error: `"${k}" must be a whole number of bytes, zero or more.` };
  }
  const headlineBytes = s.headlineBytes as number, safeBytes = s.safeBytes as number, reviewBytes = s.reviewBytes as number;
  const diskTotalBytes = s.diskTotalBytes as number;
  if (diskTotalBytes <= 0) return { ok: false, error: '"diskTotalBytes" must be more than zero.' };
  if (safeBytes + reviewBytes > diskTotalBytes) return { ok: false, error: 'Safe and worth-a-look bytes add up to more than the whole disk, so these numbers cannot be right.' };
  if (headlineBytes > safeBytes + reviewBytes) return { ok: false, error: 'The headline is bigger than safe plus worth a look, so these numbers cannot be right.' };
  if (!Array.isArray(s.ecosystems)) return { ok: false, error: 'The summary has no "ecosystems" list.' };
  if (s.ecosystems.length > ECOSYSTEMS.length) return { ok: false, error: `The summary lists ${s.ecosystems.length} ecosystems; diskdebt has ${ECOSYSTEMS.length} at most.` };
  const seen = new Set<string>();
  const ecosystems: Ecosystem[] = [];
  for (let i = 0; i < s.ecosystems.length; i++) {
    const e = s.ecosystems[i];
    const where = `Ecosystem ${i + 1}`;
    if (!isObj(e)) return { ok: false, error: `${where} is not an object.` };
    if (typeof e.id !== 'string' || !BY_ID.has(e.id)) return { ok: false, error: `${where} has an unknown id ${JSON.stringify(e.id)}. Known ids: ${ECOSYSTEMS.map((x) => x.id).join(', ')}.` };
    if (seen.has(e.id)) return { ok: false, error: `The ecosystem "${e.id}" appears twice.` };
    seen.add(e.id);
    if ('name' in e && typeof e.name !== 'string') return { ok: false, error: `${where} has a name that is not text.` };
    if (!isBytes(e.safeBytes) || !isBytes(e.reviewBytes)) return { ok: false, error: `${where} (${e.id}) needs safeBytes and reviewBytes as whole numbers of bytes.` };
    ecosystems.push({ id: e.id as EcosystemId, safeBytes: e.safeBytes, reviewBytes: e.reviewBytes });
  }
  const sumSafe = ecosystems.reduce((n, e) => n + e.safeBytes, 0);
  const sumReview = ecosystems.reduce((n, e) => n + e.reviewBytes, 0);
  if (Math.abs(sumSafe - safeBytes) > MB) return { ok: false, error: `The ecosystems add up to ${gb(sumSafe)} safe to clear, but the summary says ${gb(safeBytes)}.` };
  if (Math.abs(sumReview - reviewBytes) > MB) return { ok: false, error: `The ecosystems add up to ${gb(sumReview)} worth a look, but the summary says ${gb(reviewBytes)}.` };
  return { ok: true, value: { headlineBytes, safeBytes, reviewBytes, diskTotalBytes, ecosystems } };
}

/** What a statement shows: from a full summary or from a share link (tenths of a GB). */
export interface DebtView {
  totalBytes: number;
  safeBytes: number;
  reviewBytes: number;
  diskTotalBytes?: number;
  rows: { id: EcosystemId; bytes: number }[];
}

export function viewFromSummary(s: Summary): DebtView {
  return {
    totalBytes: s.headlineBytes, safeBytes: s.safeBytes, reviewBytes: s.reviewBytes, diskTotalBytes: s.diskTotalBytes,
    rows: s.ecosystems.map((e) => ({ id: e.id, bytes: e.safeBytes + e.reviewBytes })),
  };
}

/** Top five ecosystems by size, the rest folded into "Everything else". */
export function topRows(view: DebtView, n = 5): { label: string; bytes: number; id?: EcosystemId }[] {
  const sorted = view.rows.filter((r) => r.bytes > 0).sort((a, b) => b.bytes - a.bytes || a.id.localeCompare(b.id));
  const top = sorted.slice(0, n).map((r) => ({ label: ecosystemName(r.id), bytes: r.bytes, id: r.id }));
  const rest = sorted.slice(n).reduce((t, r) => t + r.bytes, 0);
  if (rest > 0) top.push({ label: 'Everything else', bytes: rest, id: undefined });
  return top;
}

export function debtStatement(view: DebtView, opts: { sample?: boolean; shared?: boolean } = {}): StatementData {
  const lines = topRows(view).map((r) => ({ label: r.label, value: gb(r.bytes) }));
  lines.push({ label: 'Safe to clear', value: gb(view.safeBytes) }, { label: 'Worth a look', value: gb(view.reviewBytes) });
  const pct = view.diskTotalBytes ? Math.round((view.totalBytes / view.diskTotalBytes) * 100) : null;
  const note = [
    opts.sample ? 'Sample numbers, not a real Mac.' : opts.shared ? 'Shared as a link: totals only.' : null,
    pct !== null ? `${pct}% of the disk.` : null,
    'Measured by diskdebt. Nothing was deleted.',
  ].filter(Boolean).join(' ');
  return { title: 'Disk debt statement', lines, total: { label: 'TOTAL OUTSTANDING', value: gb(view.totalBytes) }, note };
}

export const postTextFor = (view: DebtView) => `My Mac is carrying ${gb(view.totalBytes)} of disk debt. Check yours: npx diskdebt`;

const tenths = (bytes: number) => Math.min(MAX_TENTHS, Math.round(bytes / (GB / 10)));

/** Build the share query (no leading ?): t, s, e, v. Totals only. */
export function shareQuery(s: Summary): string {
  const e = s.ecosystems.map((x) => ({ code: BY_ID.get(x.id)!.code, t: tenths(x.safeBytes + x.reviewBytes) }))
    .filter((x) => x.t > 0).sort((a, b) => b.t - a.t || a.code.localeCompare(b.code)).map((x) => `${x.code}${x.t}`).join('.');
  return `t=${tenths(s.headlineBytes)}&s=${tenths(s.safeBytes)}&e=${e}&v=1`;
}

const SHARE_KEYS = ['t', 's', 'e', 'v'];

/** Does this query string try to be a share link at all? */
export function isShareQuery(search: string): boolean {
  const p = new URLSearchParams(search);
  return SHARE_KEYS.some((k) => p.has(k));
}

const INT = /^(0|[1-9]\d{0,5})$/;

/** Parse `?t=&s=&e=&v=1` strictly. */
export function parseShareQuery(search: string): Parsed<DebtView> {
  const bad = (why: string): Parsed<DebtView> => ({ ok: false, error: `This share link is not valid: ${why}. Ask for a fresh link, or run diskdebt yourself.` });
  const p = new URLSearchParams(search);
  for (const k of p.keys()) if (!SHARE_KEYS.includes(k)) return bad(`it has an unknown part "${k}"`);
  for (const k of SHARE_KEYS) {
    if (!p.has(k)) return bad(`it is missing "${k}"`);
    if (p.getAll(k).length > 1) return bad(`"${k}" appears more than once`);
  }
  if (p.get('v') !== '1') return bad('it is from a newer version of diskdebt');
  const t = p.get('t')!, s = p.get('s')!, e = p.get('e')!;
  if (!INT.test(t)) return bad('the total is not a whole number of tenths of a GB');
  if (!INT.test(s)) return bad('the safe amount is not a whole number of tenths of a GB');
  const tt = Number(t), ss = Number(s);
  if (tt > MAX_TENTHS || ss > MAX_TENTHS) return bad('a number is over the 99,999.9 GB limit');
  if (ss > tt) return bad('the safe amount is bigger than the total');
  const rows: DebtView['rows'] = [];
  if (e !== '') {
    const parts = e.split('.');
    if (parts.length > ECOSYSTEMS.length) return bad('it lists too many ecosystems');
    const seen = new Set<string>();
    for (const part of parts) {
      const m = /^([a-z]{2})(0|[1-9]\d{0,5})$/.exec(part);
      if (!m) return bad(`"${part}" is not an ecosystem code and amount`);
      const eco = BY_CODE.get(m[1]);
      if (!eco) return bad(`"${m[1]}" is not a known ecosystem code`);
      if (seen.has(m[1])) return bad(`"${m[1]}" appears twice`);
      seen.add(m[1]);
      const v = Number(m[2]);
      if (v > MAX_TENTHS) return bad('a number is over the 99,999.9 GB limit');
      rows.push({ id: eco.id, bytes: v * (GB / 10) });
    }
  }
  const sum = rows.reduce((n, r) => n + r.bytes / (GB / 10), 0);
  // Each ecosystem is rounded on its own, so allow one tenth of drift per row.
  if (sum > tt + rows.length) return bad('the ecosystems add up to more than the total');
  if (ss > sum + rows.length && rows.length) return bad('the safe amount is bigger than all ecosystems together');
  const safeBytes = ss * (GB / 10);
  const ecoBytes = rows.reduce((n, r) => n + r.bytes, 0);
  return { ok: true, value: { totalBytes: tt * (GB / 10), safeBytes, reviewBytes: Math.max(0, (rows.length ? ecoBytes : tt * (GB / 10)) - safeBytes), rows } };
}

/** The sample shown by "Load a sample": made-up numbers, stamped SAMPLE everywhere. */
export const SAMPLE_JSON = JSON.stringify({
  version: 1,
  summary: {
    headlineBytes: 43_028_000_000, safeBytes: 21_673_000_000, reviewBytes: 21_355_000_000, diskTotalBytes: 994_662_584_320,
    ecosystems: [
      { id: 'javascript', name: 'JavaScript', safeBytes: 4_210_000_000, reviewBytes: 11_420_000_000 },
      { id: 'xcode', name: 'Xcode', safeBytes: 7_880_000_000, reviewBytes: 1_240_000_000 },
      { id: 'ai-models', name: 'Local AI models', safeBytes: 0, reviewBytes: 6_160_000_000 },
      { id: 'python', name: 'Python', safeBytes: 2_310_000_000, reviewBytes: 905_000_000 },
      { id: 'docker', name: 'Docker', safeBytes: 1_960_000_000, reviewBytes: 430_000_000 },
      { id: 'homebrew', name: 'Homebrew', safeBytes: 2_840_000_000, reviewBytes: 0 },
      { id: 'rust', name: 'Rust', safeBytes: 1_473_000_000, reviewBytes: 1_200_000_000 },
      { id: 'go', name: 'Go', safeBytes: 1_000_000_000, reviewBytes: 0 },
    ],
  },
  report: { note: 'The report block is ignored by this page.' },
}, null, 2);
