/**
 * Shared helpers for the ai-agents batch (token-counter, context-packer, prompt-builder, text-chunker and the
 * config builders). Lives in a tool folder because tool folders are the only place this batch may write.
 * Imports only the kit and other small shared helpers, so it stays tiny.
 */
import { h, select, field } from '../../kit/dom';
import { engineGate } from '../../kit/engine';
import { BASE_CSS } from '../json-formatter/devkit';
import { MAC_CSS } from '../diskdebt/mackit';
import { estimate, type Piece } from './tokens';

/** The date the facts on the ai-agents pages were checked against their sources. */
export const AI_CHECKED = '4 Dec 2026';

const AI_CSS = `
.ai-note { font-size: 13px; color: var(--muted); max-width: 72ch; }
.ai-issues { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.ai-issues li { padding: 8px 12px; border-radius: 6px; font-size: 14px; background: var(--paper-2); border: 1px solid var(--rule); word-break: break-word; }
.ai-issues li[data-level=error] { background: var(--err-soft); color: var(--err); border-color: transparent; }
.ai-issues li[data-level=warn] { background: var(--amber-soft); color: var(--amber-text); border-color: transparent; }
.ai-issues li[data-level=ok] { background: var(--ok-soft); color: var(--ok); border-color: transparent; }
.ai-issues code { font: 400 0.92em var(--mono); }
.ai-card { display: flex; flex-direction: column; gap: 10px; padding: 14px 16px; background: var(--card); border: 1px solid var(--rule); border-radius: 8px; min-width: 0; }
.ai-card__head { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
`;

/** One scoped <style> per tool: the dev and mac base looks plus the batch's and the tool's own rules. */
export function css(key: string, text = ''): HTMLStyleElement {
  return h('style', { dataset: { aiCss: key } }, BASE_CSS + MAC_CSS + AI_CSS + text);
}

export type Level = 'error' | 'warn' | 'ok' | 'info';
export interface Issue { level: Level; text: string }

/** A list of validation findings. */
export function issueList(items: Issue[], label = 'Findings'): HTMLUListElement {
  return h('ul', { class: 'ai-issues', 'aria-label': label }, items.map((i) => h('li', { 'data-level': i.level }, i.text)));
}

export interface TokenizerInfo { id: string; label: string; short: string; mb: number; note: string }

export const TOKENIZERS: TokenizerInfo[] = [
  { id: 'estimate', label: 'Estimate (about 4 characters per token)', short: 'estimate', mb: 0, note: 'A quick estimate, not a real tokenizer. Good enough for English prose; code and other languages can differ a lot.' },
  { id: 'Xenova/gpt-4o', label: 'GPT-4o tokenizer (o200k_base)', short: 'o200k_base', mb: 9.7, note: 'OpenAI\'s o200k_base encoding, as used by GPT-4o. Exact for models that use it; for other models it is a close guide.' },
  { id: 'Xenova/gpt-4', label: 'GPT-4 tokenizer (cl100k_base)', short: 'cl100k_base', mb: 4.2, note: 'OpenAI\'s cl100k_base encoding, as used by GPT-4 and GPT-3.5 Turbo.' },
  { id: 'Xenova/claude-tokenizer', label: 'Claude legacy tokenizer', short: 'Claude legacy', mb: 1.8, note: 'The tokenizer Anthropic published in its Python SDK for older Claude models. Current Claude models use a newer tokenizer that is not public, so for them this is an estimate.' },
];

export const tokenizerInfo = (id: string) => TOKENIZERS.find((t) => t.id === id) || TOKENIZERS[0];

let worker: Worker | null = null;
let seq = 0;
const waiting = new Map<number, { resolve(v: unknown): void; reject(e: Error): void; progress?(p: number): void }>();

function call<T>(msg: Record<string, unknown>, progress?: (p: number) => void): Promise<T> {
  if (!worker) {
    worker = new Worker(new URL('./tok-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (ev: MessageEvent<{ id: number; type: string; result?: unknown; message?: string; p?: number }>) => {
      const m = ev.data; const w = waiting.get(m.id);
      if (!w) return;
      if (m.type === 'progress') { w.progress?.(m.p || 0); return; }
      waiting.delete(m.id);
      if (m.type === 'done') w.resolve(m.result); else w.reject(new Error(m.message || 'The tokenizer stopped.'));
    };
    worker.onerror = (ev) => { for (const w of waiting.values()) w.reject(new Error(ev.message || 'The tokenizer stopped.')); waiting.clear(); worker = null; };
  }
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    waiting.set(id, { resolve: resolve as (v: unknown) => void, reject, progress });
    worker!.postMessage({ ...msg, id });
  });
}

/** Count tokens for each text with the chosen tokenizer ("estimate" runs inline). */
export async function countTokens(model: string, texts: string[]): Promise<number[]> {
  if (model === 'estimate') return texts.map(estimate);
  return call<number[]>({ type: 'count', model, texts });
}

export const tokenPieces = (model: string, text: string, limit: number) => call<{ total: number; pieces: Piece[] }>({ type: 'pieces', model, text, limit });
export const encodeTokens = (model: string, text: string) => call<number[]>({ type: 'encode', model, text });

const ready = new Set<string>();

/**
 * A labelled tokenizer select. Real tokenizers are gated behind engineGate (size shown first). `onChange` fires
 * once the chosen tokenizer is ready to use (immediately for the estimate).
 */
export function tokenizerPicker(onChange: (id: string) => void, initial = 'estimate', label = 'Tokenizer'): { el: HTMLElement; get(): string; isReady(): boolean } {
  let current = initial;
  const gateSlot = h('div');
  const note = h('p', { class: 'ai-note' });
  const sel = select(TOKENIZERS.map((t) => ({ value: t.id, label: t.mb ? `${t.label}, ${t.mb} MB` : t.label })), initial, (v) => choose(v));
  function choose(v: string) {
    current = v;
    const info = tokenizerInfo(v);
    note.textContent = info.note;
    gateSlot.replaceChildren();
    if (v === 'estimate' || ready.has(v)) { onChange(v); return; }
    const gate = engineGate(`the ${info.short} tokenizer`, info.mb, async (progress) => {
      await call({ type: 'load', model: v }, (p) => progress(p, `Downloading the ${info.short} tokenizer`));
    });
    gateSlot.append(gate.el);
    gate.ready.then(() => { ready.add(v); if (current === v) onChange(v); });
  }
  const el = h('div', { class: 'stack', style: 'gap:8px' }, field(label, sel), note, gateSlot);
  queueMicrotask(() => { note.textContent = tokenizerInfo(current).note; if (current !== 'estimate') choose(current); });
  return { el, get: () => current, isReady: () => current === 'estimate' || ready.has(current) };
}
