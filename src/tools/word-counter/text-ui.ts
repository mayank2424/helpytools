/**
 * Shared building blocks for the text and documents batch (word counter, case converter, sort lines and
 * friends). Lives here because every tool folder must be a tool; the other text tools import it.
 * Only the kit and tiny code are imported statically, so tool pages stay small.
 */
import type { ToolContext } from '../../kit/types';
import { h, button, field, textarea, copyButton, announce, debounce, id } from '../../kit/dom';
import { matchesAccept, extOf, makeFile } from '../../kit/files';
import { downloadFile } from '../../kit/download';
import { runJob } from '../../kit/job';

export const TEXT_ACCEPT = ['.txt', '.md', '.markdown', '.text', 'text/plain', 'text/markdown'];
export const DOCX_ACCEPT = ['.docx'];

/** Size limit for text pasted or opened in live tools. Above this the page would get sluggish. */
export const MAX_TEXT_BYTES = 20 * 1024 * 1024;

const CSS = `
.tx { display: flex; flex-direction: column; gap: 16px; }
.tx__bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.tx__bar .tx__meta { margin-left: auto; font: 400 13px/1.3 var(--mono); color: var(--muted); }
.tx__file { position: relative; overflow: hidden; }
.tx__file input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: 0; }
.tx__file:focus-within { outline: 2px solid var(--focus); outline-offset: 2px; }
.tx .textarea { min-height: 240px; }
.tx .textarea[readonly] { background: var(--paper-2); }
.tx .textarea.is-drop { border-color: var(--ink); box-shadow: 0 0 0 3px var(--amber-soft); }
.tx__opts { display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: flex-end; }
.tx__opts .field { min-width: 140px; }
.tx__opts .check { min-height: 40px; }
.tx__status { font: 400 13px/1.4 var(--mono); color: var(--muted); }
.tx__status.is-err { color: var(--err); }
@media (max-width: 560px) { .tx__bar .tx__meta { margin-left: 0; width: 100%; } }
`;

/** Inject the shared text-tool CSS (once per root). */
export function textStyles(root: HTMLElement, extra = ''): void {
  root.append(h('style', null, CSS + extra));
}

/** A small "Open a file" button with a real file input inside, so drop tests and assistive tech work. */
export function fileButton(opts: { label?: string; accept: string[]; multiple?: boolean; onFiles(files: File[]): void; onReject?(files: File[]): void }): HTMLLabelElement {
  const inp = h('input', { type: 'file', accept: opts.accept.join(','), multiple: !!opts.multiple, 'aria-label': opts.label || 'Open a file' }) as HTMLInputElement;
  inp.addEventListener('change', () => {
    const list = Array.from(inp.files || []);
    inp.value = '';
    take(list, opts);
  });
  return h('label', { class: 'btn btn--ghost btn--sm tx__file' }, h('span', { 'aria-hidden': 'true' }, opts.label || 'Open a file'), inp) as HTMLLabelElement;
}

function take(list: File[], opts: { accept: string[]; multiple?: boolean; onFiles(files: File[]): void; onReject?(files: File[]): void }) {
  const ok = list.filter((f) => matchesAccept(f, opts.accept));
  const bad = list.filter((f) => !matchesAccept(f, opts.accept));
  if (bad.length) opts.onReject?.(bad);
  if (ok.length) opts.onFiles(opts.multiple ? ok : ok.slice(0, 1));
}

/** Let files be dropped straight onto a textarea (or any element). */
export function acceptDrops(el: HTMLElement, opts: { accept: string[]; multiple?: boolean; onFiles(files: File[]): void; onReject?(files: File[]): void }): void {
  const on = (v: boolean) => el.classList.toggle('is-drop', v);
  el.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault(); e.stopPropagation(); on(true);
  });
  el.addEventListener('dragleave', () => on(false));
  el.addEventListener('drop', (e) => {
    const files = Array.from(e.dataTransfer?.files || []);
    if (!files.length) return;
    e.preventDefault(); e.stopPropagation(); on(false);
    take(files, opts);
  });
}

/** Human list of accepted extensions: ".txt, .md or .docx". */
export function acceptList(accept: string[]): string {
  const exts = Array.from(new Set(accept.filter((a) => a.startsWith('.'))));
  if (exts.length <= 1) return exts.join('');
  return `${exts.slice(0, -1).join(', ')} or ${exts[exts.length - 1]}`;
}

/** Read text from a .txt or .md file, or the plain text of a .docx (in a worker). */
export async function readTextFile(file: File): Promise<string> {
  if (file.size > MAX_TEXT_BYTES) throw new Error(`${file.name} is larger than 20 MB. This tool works with text files up to 20 MB.`);
  if (extOf(file.name) === 'docx') {
    const out = await runDocx(file, 'text', false);
    return out.text;
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (looksBinary(bytes)) throw new Error(`${file.name} does not look like a text file. Open a plain text file such as .txt or .md.`);
  return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
}

/** NUL bytes in the first 8 KB mean the file is binary, not text. */
export function looksBinary(bytes: Uint8Array): boolean {
  const n = Math.min(bytes.length, 8192);
  for (let i = 0; i < n; i++) if (bytes[i] === 0) return true;
  return false;
}

export interface DocxOut { text: string; messages: string[]; images: number }

/** Convert a .docx in the word-to-markdown worker. mode: html (images as data URLs or dropped) or plain text. */
export async function runDocx(file: File, mode: 'html' | 'text', keepImages: boolean, signal?: AbortSignal): Promise<DocxOut> {
  const buf = await file.arrayBuffer();
  try {
    return await runJob<DocxOut>(() => new Worker(new URL('../word-to-markdown/worker.ts', import.meta.url), { type: 'module' }), { buf, mode, keepImages }, { transfer: [buf], signal });
  } catch (e) {
    if (e instanceof Error && e.name === 'JobAborted') throw e;
    throw new Error(`${file.name} could not be read as a Word document. This tool opens .docx files (Word 2007 and later); older .doc files need to be saved as .docx first.`);
  }
}

export interface LiveOptions {
  /** Label above the input box. */
  inputLabel?: string;
  placeholder?: string;
  /** The "Try an example" text. */
  sample: string;
  /** Files the Open button and drops accept. Defaults to .txt and .md. */
  accept?: string[];
  /** Options shown between the input and the output. */
  options?: HTMLElement | null;
  /** 'text' shows a read-only output box with Copy and Download; 'none' leaves the output to the tool. */
  output?: 'text' | 'none';
  outputLabel?: string;
  /** File name for Download. */
  downloadName?: () => string;
  downloadMime?: string;
  /** Side by side input and output on wide screens (default true when there is a text output). */
  split?: boolean;
  /** Compute the result. Return the output text (for output 'text') and an optional status line. */
  compute(text: string): { output?: string; status?: string; error?: string } | void;
  /** Called when the example is loaded, before the result is computed (set example options here). */
  onSample?(): void;
  /** Called when a file has been loaded into the input. */
  onFile?(file: File, text: string): void;
  /** Accept several files at once; the first is loaded into the input and all are passed here. */
  multiple?: boolean;
  onFiles?(files: File[]): void;
}

export interface LiveTool {
  input: HTMLTextAreaElement;
  output: HTMLTextAreaElement | null;
  status: HTMLElement;
  /** Recompute now (call after an option changes). */
  refresh(): void;
  setText(text: string): void;
  /** The output area slot for tools that render their own result. */
  slot: HTMLElement;
  /** Set the output later (for async work); Copy and Download use it. */
  setOutput(text: string): void;
  setStatus(text: string, isError?: boolean): void;
}

/**
 * The standard live text tool: input box (paste, type, open or drop a file), options, and a result that
 * updates as you type, with Copy and Download.
 */
export function liveTool(root: HTMLElement, ctx: ToolContext, o: LiveOptions): LiveTool {
  const accept = o.accept || TEXT_ACCEPT;
  const showOut = (o.output || 'text') === 'text';
  const input = textarea({ placeholder: o.placeholder || 'Paste or type your text here, or drop a file.', rows: 12 });
  const meta = h('span', { class: 'tx__meta', 'aria-hidden': 'true' });
  const status = h('p', { class: 'tx__status', role: 'status' });
  const output = showOut ? textarea({ readonly: true, rows: 12, 'aria-label': o.outputLabel || 'Result' }) : null;
  let lastOut = '';

  const loadFiles = async (files: File[]) => {
    ctx.error(null);
    try {
      const f = files[0];
      const text = await readTextFile(f);
      input.value = text;
      o.onFile?.(f, text);
      run();
      o.onFiles?.(files);
      announce(`Opened ${f.name}.`);
    } catch (e) {
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  };
  const reject = (bad: File[]) => ctx.error(`${bad[0].name} is not a file this tool can open. It opens ${acceptList(accept)} files.`);
  acceptDrops(input, { accept, multiple: o.multiple, onFiles: loadFiles, onReject: reject });

  const run = () => {
    const text = input.value;
    meta.textContent = text.length ? `${text.length.toLocaleString('en-US')} chars` : '';
    let r: ReturnType<LiveOptions['compute']>;
    try { r = o.compute(text); } catch (e) { r = { error: e instanceof Error ? e.message : String(e) }; }
    if (output && r?.output !== undefined) { lastOut = r.output; output.value = lastOut; }
    status.textContent = r?.error || r?.status || '';
    status.classList.toggle('is-err', !!r?.error);
  };
  const slow = debounce(run, 250);
  const fast = debounce(run, 60);
  input.addEventListener('input', () => (input.value.length > 200_000 ? slow() : fast()));

  const sampleBtn = button('Try an example', () => { input.value = o.sample; o.onSample?.(); ctx.error(null); run(); announce('Example loaded.'); }, 'ghost', { class: 'btn--sm' });
  const clearBtn = button('Clear', () => { input.value = ''; ctx.error(null); run(); input.focus(); }, 'ghost', { class: 'btn--sm' });
  const openBtn = fileButton({ accept, multiple: o.multiple, label: o.multiple ? 'Open files' : 'Open a file', onFiles: loadFiles, onReject: reject });
  const inField = field(o.inputLabel || 'Your text', input);
  const inBlock = h('div', { class: 'stack' }, inField, h('div', { class: 'tx__bar' }, sampleBtn, openBtn, clearBtn, meta));

  const slot = h('div', { class: 'stack' });
  if (output) {
    const outId = id('out');
    output.id = outId;
    const dl = button('Download', () => {
      const name = o.downloadName ? o.downloadName() : 'text.txt';
      downloadFile(makeFile(lastOut, name, o.downloadMime));
    }, 'ghost', { class: 'btn--sm' });
    slot.append(h('div', { class: 'field' }, h('label', { for: outId }, o.outputLabel || 'Result'), output), h('div', { class: 'tx__bar' }, copyButton(() => lastOut), dl));
  }
  const body = (o.split ?? showOut) ? h('div', { class: 'split' }, inBlock, slot) : h('div', { class: 'stack' }, inBlock, slot);
  root.classList.add('tx');
  textStyles(root);
  root.append(...[o.options || null, body, status].filter((x): x is HTMLElement => !!x));

  if (ctx.initialFiles.length) void loadFiles(ctx.initialFiles);
  else run();
  return {
    input, output, status, refresh: run, setText: (t) => { input.value = t; run(); }, slot,
    setOutput: (t) => { lastOut = t; if (output) output.value = t; },
    setStatus: (t, err = false) => { status.textContent = t; status.classList.toggle('is-err', err); },
  };
}

/** Options row helper: wraps controls in labelled fields. */
export function opts(...children: (HTMLElement | null | false)[]): HTMLElement {
  return h('div', { class: 'tx__opts' }, children.filter((c): c is HTMLElement => !!c));
}

/** A visible label for a group control such as segmented(). */
export function labelled(label: string, el: HTMLElement): HTMLElement {
  const lid = id('lbl');
  el.setAttribute('aria-labelledby', lid);
  return h('div', { class: 'field' }, h('span', { class: 'label', id: lid }, label), el);
}
