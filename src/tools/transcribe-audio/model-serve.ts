/// <reference lib="webworker" />
/**
 * Worker side of a long-lived model worker (see model-client.ts). The model loads once, then serves many runs.
 * Shared by transcribe-audio, auto-captions, remove-background and upscale-image.
 */

export type Progress = (p: number, label?: string) => void;

export interface ModelHandlers<I, O> {
  load(progress: Progress): Promise<void>;
  run(input: I, progress: Progress, partial: (data: unknown) => void): Promise<O>;
  transferOf?(out: O): Transferable[];
}

export function serveModel<I, O>(handlers: ModelHandlers<I, O>) {
  const scope = self as unknown as DedicatedWorkerGlobalScope;
  let loading: Promise<void> | null = null;
  scope.onmessage = async (ev: MessageEvent<{ type: 'load' } | { type: 'run'; input: I }>) => {
    const progress: Progress = (p, label) => scope.postMessage({ type: 'progress', p, label });
    try {
      loading ??= handlers.load(progress);
      try { await loading; } catch (e) { loading = null; throw e; }
      if (ev.data.type === 'load') { scope.postMessage({ type: 'ready' }); return; }
      const result = await handlers.run(ev.data.input, progress, (data) => scope.postMessage({ type: 'partial', data }));
      scope.postMessage({ type: 'done', result }, handlers.transferOf ? handlers.transferOf(result) : []);
    } catch (e) {
      scope.postMessage({ type: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  };
}

/** Fetch a same-origin engine file with byte progress. */
export async function fetchBytes(url: string, onBytes: (got: number) => void): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not download ${url.split('/').pop()} (${res.status}).`);
  if (!res.body) { const b = await res.arrayBuffer(); onBytes(b.byteLength); return b; }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length; onBytes(got);
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out.buffer;
}
