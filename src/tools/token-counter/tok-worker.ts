/// <reference lib="webworker" />
/**
 * Tokenizer worker shared by the ai-agents tools. Loads tokenizer.json and tokenizer_config.json from
 * /engines/models/<id>/ (HelpyTools's own origin) and builds a transformers.js tokenizer from them. No model weights,
 * no onnxruntime session, nothing from a CDN.
 */
import { groupPieces } from './tokens';

type Tok = { encode(t: string, o: { add_special_tokens: boolean }): number[]; decode(ids: number[], o?: Record<string, unknown>): string };
type Msg =
  | { id: number; type: 'load'; model: string }
  | { id: number; type: 'count'; model: string; texts: string[] }
  | { id: number; type: 'pieces'; model: string; text: string; limit: number }
  | { id: number; type: 'encode'; model: string; text: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;
const toks = new Map<string, Promise<Tok>>();

async function fetchJson(url: string, onBytes: (n: number, total: number) => void): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not download ${url.split('/').pop()} (${res.status}).`);
  const total = Number(res.headers.get('content-length') || 0);
  if (!res.body) return res.json();
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length; onBytes(got, total);
  }
  const all = new Uint8Array(got);
  let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(all));
}

function load(model: string, id: number): Promise<Tok> {
  let p = toks.get(model);
  if (!p) {
    p = (async () => {
      const base = `${self.location.origin}/engines/models/${model}/`;
      const [json, config, mod] = await Promise.all([
        fetchJson(`${base}tokenizer.json`, (n, total) => scope.postMessage({ id, type: 'progress', p: total ? n / total : 0 })),
        fetchJson(`${base}tokenizer_config.json`, () => {}),
        import('@huggingface/transformers'),
      ]);
      const { env, PreTrainedTokenizer } = mod;
      env.allowRemoteModels = false;
      const T = PreTrainedTokenizer as unknown as new (j: unknown, c: unknown) => Tok;
      return new T(json, config);
    })();
    toks.set(model, p);
    p.catch(() => toks.delete(model));
  }
  return p;
}

scope.onmessage = async (ev: MessageEvent<Msg>) => {
  const m = ev.data;
  try {
    const tok = await load(m.model, m.id);
    let result: unknown = true;
    if (m.type === 'count') result = m.texts.map((t) => (t ? tok.encode(t, { add_special_tokens: false }).length : 0));
    else if (m.type === 'encode') result = tok.encode(m.text, { add_special_tokens: false });
    else if (m.type === 'pieces') {
      const ids = tok.encode(m.text, { add_special_tokens: false });
      result = { total: ids.length, pieces: groupPieces(ids.slice(0, m.limit), (x) => tok.decode(x)) };
    }
    scope.postMessage({ id: m.id, type: 'done', result });
  } catch (e) {
    scope.postMessage({ id: m.id, type: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
