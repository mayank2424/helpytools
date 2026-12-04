/// <reference lib="webworker" />
/**
 * Worker-side setup for @huggingface/transformers: never contact huggingface.co, read models from /engines/models/
 * and onnxruntime-web from /engines/ort/. Every file is downloaded once here with byte progress, then served to the
 * library from memory, so nothing is fetched twice. Shared by the Whisper and upscale workers.
 */
import { fetchBytes, type Progress } from './model-serve';

export const ORT_WASM = '/engines/ort/ort-wasm-simd-threaded.asyncify.wasm';
export const ORT_MJS = '/engines/ort/ort-wasm-simd-threaded.asyncify.mjs';

export async function prepareTransformers(files: { path: string; bytes: number }[], progress: Progress, label: string) {
  const tf = await import('@huggingface/transformers');
  const { env } = tf;
  const origin = self.location.origin;
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = '/engines/models/';
  env.useBrowserCache = false;
  (env as { useWasmCache?: boolean }).useWasmCache = false;

  const all = [{ path: ORT_WASM, bytes: 26_861_777 }, ...files];
  const total = all.reduce((n, f) => n + f.bytes, 0);
  const got = new Map<string, number>();
  const store = new Map<string, ArrayBuffer>();
  const report = () => progress(Math.min(1, [...got.values()].reduce((a, b) => a + b, 0) / total), label);
  // Two at a time: quick on a fast line, and each file's progress still shows.
  const queue = [...all];
  const lane = async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const path = f.path;
      store.set(path, await fetchBytes(`${origin}${path}`, (n) => { got.set(path, n); report(); }));
    }
  };
  await Promise.all([lane(), lane()]);

  const realFetch = self.fetch.bind(self);
  (env as unknown as { fetch: typeof fetch }).fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const u = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, origin);
    const hit = u.origin === origin ? store.get(u.pathname) : undefined;
    if (hit) return new Response(hit.slice(0), { status: 200, headers: { 'content-length': String(hit.byteLength), 'content-type': u.pathname.endsWith('.json') ? 'application/json' : 'application/octet-stream' } });
    if (u.origin === origin && u.pathname.startsWith('/engines/models/')) return new Response(null, { status: 404 });
    if (u.origin !== origin) throw new Error('Blocked a request outside HelpyTools.');
    return realFetch(input, init);
  };
  const wasm = env.backends.onnx.wasm!;
  wasm.numThreads = 1;
  wasm.wasmPaths = { mjs: `${origin}${ORT_MJS}`, wasm: `${origin}${ORT_WASM}` };
  wasm.wasmBinary = store.get(ORT_WASM)!;
  /** Free the downloaded copies once the model is built. */
  const release = () => store.clear();
  return { tf, release };
}
