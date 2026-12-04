/**
 * Heavy engines (ffmpeg, OCR, AI models) are fetched from HelpyTools's own origin on first use,
 * with the size shown up front, then cached by the service worker for offline use.
 */
import { h, button, progress } from './dom';

const loaded = new Map<string, Promise<void>>();

/** Fetch a URL with progress (bytes) and return the bytes. */
export async function fetchWithProgress(url: string, onProgress?: (p: number) => void, signal?: AbortSignal): Promise<Uint8Array> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Could not download ${url.split('/').pop()} (${res.status}).`);
  const total = Number(res.headers.get('content-length') || 0);
  if (!res.body || !total) { const b = new Uint8Array(await res.arrayBuffer()); onProgress?.(1); return b; }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length; onProgress?.(Math.min(1, got / total));
  }
  const out = new Uint8Array(got);
  let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

export interface EngineGate {
  el: HTMLElement;
  /** Resolves once the user has the engine (auto-starts if already cached in this session). */
  ready: Promise<void>;
}

/**
 * Show a one-time download notice for an engine, then run `load` with progress.
 * `load` should do the actual fetching (e.g. ffmpeg.load or a model download).
 */
export function engineGate(name: string, approxMB: number, load: (onProgress: (p: number, label?: string) => void) => Promise<void>, opts: { autoStart?: boolean } = {}): EngineGate {
  const prog = progress();
  const msg = h('p', null, `This tool uses ${name}, a one-time download of about ${approxMB} MB. After that it works offline.`);
  const err = h('p', { class: 'notice notice--err', role: 'alert', hidden: true });
  let resolveReady!: () => void;
  const ready = new Promise<void>((r) => (resolveReady = r));
  const start = button(`Download ${name} (${approxMB} MB)`, () => run(), '', { class: 'btn--sm' });
  const el = h('div', { class: 'engine notice', 'data-engine': name }, msg, h('div', { class: 'row' }, start), prog.el, err);

  const run = () => {
    if (!loaded.has(name)) loaded.set(name, load((p, label) => prog.set(p, label || `Downloading ${name}`)));
    start.disabled = true; err.hidden = true; prog.busy(`Preparing ${name}`);
    loaded.get(name)!.then(() => {
      el.hidden = true; resolveReady();
    }).catch((e: unknown) => {
      loaded.delete(name);
      prog.hide(); start.disabled = false; start.textContent = 'Try again';
      err.hidden = false;
      err.textContent = `${name} did not download${e instanceof Error && e.message ? `: ${e.message}` : ''}. Check your connection and try again.`;
    });
  };
  // Already downloaded earlier (cached): start straight away without asking.
  const cached = typeof localStorage !== 'undefined' && localStorage.getItem(`helpytools:engine:${name}`) === '1';
  if (opts.autoStart || cached || loaded.has(name)) queueMicrotask(run);
  ready.then(() => { try { localStorage.setItem(`helpytools:engine:${name}`, '1'); } catch { /* ignore */ } });
  return { el, ready };
}
