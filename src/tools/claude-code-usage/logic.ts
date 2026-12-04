/** Claude Code usage: aggregate token usage from session logs (.jsonl). No DOM, runs in a worker and in tests. */

/** USD per million tokens. Source: platform.claude.com/docs/en/about-claude/pricing, checked 2 Dec 2026. */
export interface Price { input: number; write5m: number; write1h: number; read: number; output: number }
export const PRICES_CHECKED = '2 Dec 2026';
export const PRICES_SOURCE = 'https://platform.claude.com/docs/en/about-claude/pricing';

const P = (input: number, write5m: number, write1h: number, read: number, output: number): Price => ({ input, write5m, write1h, read, output });
const OPUS_5 = P(5, 6.25, 10, 0.5, 25);
const OPUS_4 = P(15, 18.75, 30, 1.5, 75);
const SONNET_4 = P(3, 3.75, 6, 0.3, 15);
const FABLE_52 = P(8, 10, 16, 0.2, 40);
const FABLE_51 = P(10, 12.5, 20, 0.25, 50);
const FABLE_5 = P(10, 12.5, 20, 1, 50);

export const PRICES: Record<string, Price> = {
  'claude-fable-5-2': FABLE_52, 'claude-mythos-5-2': FABLE_52,
  'claude-fable-5-1': FABLE_51, 'claude-mythos-5-1': FABLE_51,
  'claude-fable-5': FABLE_5, 'claude-mythos-5': FABLE_5,
  'claude-opus-5-5': P(4, 5, 8, 0.2, 20),
  'claude-opus-5': OPUS_5, 'claude-opus-4-8': OPUS_5, 'claude-opus-4-7': OPUS_5, 'claude-opus-4-6': OPUS_5, 'claude-opus-4-5': OPUS_5,
  'claude-opus-4-1': OPUS_4, 'claude-opus-4': OPUS_4,
  'claude-sonnet-5-5': P(2, 2.5, 4, 0.1, 10),
  'claude-sonnet-5': P(2, 2.5, 4, 0.2, 10),
  'claude-sonnet-4-6': SONNET_4, 'claude-sonnet-4-5': SONNET_4, 'claude-sonnet-4': SONNET_4,
  'claude-haiku-5-5': P(0.1, 0.125, 0.2, 0.01, 0.5),
  'claude-haiku-4-5': P(1, 1.25, 2, 0.1, 5),
};
/** Haiku 5.5 charges more when a prompt (input plus cache reads and writes) is over 100,000 tokens. */
const HAIKU_55_LONG = P(0.5, 0.625, 1, 0.05, 2.5);
/** US-only inference costs 1.1x on Claude 4.6 and later models. */
const US_ONLY_MODELS = /^claude-(opus-4-[6-9]|opus-5|sonnet-4-6|sonnet-5|haiku-5|fable|mythos)/;

/** "claude-haiku-4-5-20251001" -> "claude-haiku-4-5"; strips a "[1m]" suffix too. */
export function normaliseModel(model: string): string {
  return model.trim().toLowerCase().replace(/\[[^\]]*\]$/, '').replace(/-\d{8}$/, '');
}

export function priceFor(model: string): Price | null { return PRICES[normaliseModel(model)] || null; }

export interface Tokens { input: number; output: number; write5m: number; write1h: number; read: number }
const zero = (): Tokens => ({ input: 0, output: 0, write5m: 0, write1h: 0, read: 0 });
export const totalTokens = (t: Tokens) => t.input + t.output + t.write5m + t.write1h + t.read;

/** Cost of one message in USD, or null when the model or mode has no verified price. */
export function costOf(model: string, t: Tokens, opts: { speed?: string; geo?: string } = {}): number | null {
  if (opts.speed && opts.speed !== 'standard') return null;
  const m = normaliseModel(model);
  let p = PRICES[m];
  if (!p) return null;
  if (m === 'claude-haiku-5-5' && t.input + t.read + t.write5m + t.write1h > 100_000) p = HAIKU_55_LONG;
  const usd = (t.input * p.input + t.write5m * p.write5m + t.write1h * p.write1h + t.read * p.read + t.output * p.output) / 1e6;
  return opts.geo === 'us' && US_ONLY_MODELS.test(m) ? usd * 1.1 : usd;
}

interface Entry { model: string; day: string; project: string; session: string; sidechain: boolean; t: Tokens; speed?: string; geo?: string; ts: number }

export interface Bucket extends Tokens { key: string; messages: number; cost: number; unpriced: number }
export interface SessionRow extends Bucket { project: string; start: number; end: number }
export interface UsageResult {
  totals: Bucket;
  byDay: Bucket[];
  byProject: Bucket[];
  byModel: Bucket[];
  sessions: number;
  topSessions: SessionRow[];
  subagentMessages: number;
  messages: number;
  duplicates: number;
  badLines: number;
  unpricedModels: string[];
  firstDay: string | null;
  lastDay: string | null;
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Local calendar day (YYYY-MM-DD) of an ISO timestamp. */
export function localDay(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "/Users/ana/Work/app" -> "~/Work/app". */
export function shortPath(p: string): string {
  return p.replace(/^\/Users\/[^/]+(?=\/|$)/, '~').replace(/^\/home\/[^/]+(?=\/|$)/, '~');
}

export class UsageAggregator {
  private entries = new Map<string, Entry>();
  duplicates = 0;
  badLines = 0;

  /** Add one line of a session log. `folder` is the project folder name, used when a line has no cwd. */
  addLine(line: string, folder = ''): void {
    if (!line.includes('"usage"')) return;
    let o: unknown;
    try { o = JSON.parse(line); } catch { this.badLines++; return; }
    if (!isObj(o) || o.type !== 'assistant' || !isObj(o.message)) return;
    const msg = o.message;
    const u = msg.usage;
    if (!isObj(u)) return;
    const model = typeof msg.model === 'string' ? msg.model : '';
    if (!model || model === '<synthetic>') return;
    const ts = typeof o.timestamp === 'string' ? Date.parse(o.timestamp) : NaN;
    if (!Number.isFinite(ts)) return;
    const cc = isObj(u.cache_creation) ? u.cache_creation : null;
    const writeTotal = num(u.cache_creation_input_tokens);
    let write5m = writeTotal, write1h = 0;
    if (cc && ('ephemeral_5m_input_tokens' in cc || 'ephemeral_1h_input_tokens' in cc)) {
      write5m = num(cc.ephemeral_5m_input_tokens); write1h = num(cc.ephemeral_1h_input_tokens);
      if (write5m + write1h < writeTotal) write5m += writeTotal - write5m - write1h;
    }
    const t: Tokens = { input: num(u.input_tokens), output: num(u.output_tokens), write5m, write1h, read: num(u.cache_read_input_tokens) };
    const cwd = typeof o.cwd === 'string' && o.cwd ? shortPath(o.cwd) : folder || 'Unknown project';
    const id = typeof msg.id === 'string' ? msg.id : typeof o.uuid === 'string' ? o.uuid : `${ts}-${this.entries.size}`;
    const key = `${id}|${typeof o.requestId === 'string' ? o.requestId : ''}`;
    const prev = this.entries.get(key);
    if (prev) {
      // The same API message is logged once per content block; usage can grow as it streams. Keep the largest.
      this.duplicates++;
      for (const k of Object.keys(t) as (keyof Tokens)[]) prev.t[k] = Math.max(prev.t[k], t[k]);
      return;
    }
    this.entries.set(key, {
      model: normaliseModel(model), day: localDay(ts), project: cwd, session: typeof o.sessionId === 'string' ? o.sessionId : 'unknown',
      sidechain: o.isSidechain === true, t, speed: typeof u.speed === 'string' ? u.speed : undefined,
      geo: typeof u.inference_geo === 'string' ? u.inference_geo : undefined, ts,
    });
  }

  addText(text: string, folder = ''): void { for (const line of text.split('\n')) this.addLine(line, folder); }

  result(topN = 10): UsageResult {
    const mk = (key: string): Bucket => ({ key, ...zero(), messages: 0, cost: 0, unpriced: 0 });
    const totals = mk('total');
    const days = new Map<string, Bucket>(), projects = new Map<string, Bucket>(), models = new Map<string, Bucket>();
    const sessions = new Map<string, SessionRow>();
    const unpriced = new Set<string>();
    let sub = 0;
    const put = (b: Bucket, e: Entry, c: number | null) => {
      for (const k of Object.keys(e.t) as (keyof Tokens)[]) b[k] += e.t[k];
      b.messages++;
      if (c === null) b.unpriced++; else b.cost += c;
    };
    const get = (m: Map<string, Bucket>, k: string) => { let b = m.get(k); if (!b) { b = mk(k); m.set(k, b); } return b; };
    for (const e of this.entries.values()) {
      const c = costOf(e.model, e.t, { speed: e.speed, geo: e.geo });
      if (c === null) unpriced.add(e.speed && e.speed !== 'standard' ? `${e.model} (${e.speed} mode)` : e.model);
      put(totals, e, c); put(get(days, e.day), e, c); put(get(projects, e.project), e, c); put(get(models, e.model), e, c);
      let s = sessions.get(e.session);
      if (!s) { s = { ...mk(e.session), project: e.project, start: e.ts, end: e.ts }; sessions.set(e.session, s); }
      put(s, e, c); s.start = Math.min(s.start, e.ts); s.end = Math.max(s.end, e.ts);
      if (e.sidechain) sub++;
    }
    const bySize = (a: Bucket, b: Bucket) => totalTokens(b) - totalTokens(a) || a.key.localeCompare(b.key);
    const byDay = [...days.values()].sort((a, b) => a.key.localeCompare(b.key));
    return {
      totals, byDay, byProject: [...projects.values()].sort(bySize), byModel: [...models.values()].sort(bySize),
      sessions: sessions.size, topSessions: [...sessions.values()].sort(bySize).slice(0, topN),
      subagentMessages: sub, messages: this.entries.size, duplicates: this.duplicates, badLines: this.badLines,
      unpricedModels: [...unpriced].sort(), firstDay: byDay[0]?.key || null, lastDay: byDay.at(-1)?.key || null,
    };
  }
}

/** 1234 -> "1,234", 12345 -> "12.3K", 4560000 -> "4.56M", 1230000000 -> "1.23B". */
export function compact(n: number): string {
  if (n < 10_000) return Math.round(n).toLocaleString('en-US');
  if (n < 1e6) return `${(n / 1e3).toFixed(1)}K`;
  if (n < 1e9) return `${(n / 1e6).toFixed(2)}M`;
  return `${(n / 1e9).toFixed(2)}B`;
}

export const usd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
