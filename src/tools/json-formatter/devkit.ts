/**
 * Shared helpers for the Developer batch (live text tools). Lives here because tool folders are the only
 * place this batch may write; every dev tool imports it from '../json-formatter/devkit'.
 * Imports only the kit, so it stays tiny.
 */
import { h, button, copyButton, field, textarea, announce, id } from '../../kit/dom';
import { downloadFile } from '../../kit/download';
import { makeFile, acceptAttr, matchesAccept } from '../../kit/files';

/** One scoped <style> for a tool: the shared dev look plus the tool's own rules. */
export function css(key: string, text = ''): HTMLStyleElement {
  return h('style', { dataset: { devCss: key } }, BASE_CSS + text);
}

/** Shared look for the dev batch: output headers, code blocks, highlights. Uses only theme variables. */
export const BASE_CSS = `
.dv-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; min-height: 36px; }
.dv-head > label, .dv-head > .label { font: 500 13px/1.3 var(--mono); color: var(--muted); letter-spacing: 0.02em; }
.dv-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.dv-out { min-height: 180px; }
.dv-out[readonly] { background: var(--paper-2); }
.dv-pre { margin: 0; font: 400 14px/1.6 var(--mono); background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; padding: 12px 14px; white-space: pre-wrap; word-break: break-word; overflow: auto; max-height: 520px; min-height: 48px; }
.dv-empty { color: var(--muted); font: 400 14px/1.5 var(--sans); }
.dv-mono { font-family: var(--mono); word-break: break-all; }
.dv-ok { color: var(--ok); font-weight: 600; }
.dv-bad { color: var(--err); font-weight: 600; }
.dv-small { font-size: 13px; }
.dv-table td.dv-mono, .dv-table th.dv-mono { font-size: 13px; }
.dv-hide { display: none; }
.dv-filebtn { position: relative; overflow: hidden; }
.dv-filebtn input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: 0; }
.dv-filebtn:focus-within { outline: 2px solid var(--focus); outline-offset: 2px; }
`;

export interface TextOut {
  el: HTMLDivElement;
  area: HTMLTextAreaElement;
  set(text: string): void;
  get(): string;
}

/** Labelled read-only output with Copy and Download buttons. */
export function textOutput(label: string, opts: { filename: () => string; mime?: string; rows?: number; placeholder?: string }): TextOut {
  const area = textarea({ readonly: true, class: 'textarea dv-out', rows: opts.rows || 10, placeholder: opts.placeholder || 'The result appears here as you type.' });
  area.id = id('out');
  const copy = copyButton(() => area.value);
  const dl = button('Download', () => {
    if (!area.value) return;
    downloadFile(makeFile(area.value, opts.filename(), opts.mime || 'text/plain'));
  }, 'ghost', { class: 'btn--sm' });
  const sync = () => { copy.disabled = !area.value; dl.disabled = !area.value; };
  sync();
  const el = h('div', { class: 'field' },
    h('div', { class: 'dv-head' }, h('label', { for: area.id }, label), h('div', { class: 'dv-actions' }, copy, dl)),
    area) as HTMLDivElement;
  return { el, area, set(text) { area.value = text; sync(); }, get: () => area.value };
}

export interface TextIn {
  el: HTMLDivElement;
  area: HTMLTextAreaElement;
  actions: HTMLDivElement;
}

/** Labelled input textarea with a "Try an example" button (and optional Open file and Clear). */
export function textInput(label: string, opts: {
  placeholder?: string; rows?: number; example?: () => string; onInput: () => void;
  openFile?: { accept: string[]; label?: string; onError?: (msg: string) => void; onFile?: (f: File) => void };
}): TextIn {
  const area = textarea({ rows: opts.rows || 10, placeholder: opts.placeholder || '' });
  area.id = id('in');
  const actions = h('div', { class: 'dv-actions' }) as HTMLDivElement;
  const setValue = (v: string) => { area.value = v; opts.onInput(); };
  if (opts.example) actions.append(button('Try an example', () => { setValue(opts.example!()); area.focus(); }, 'ghost', { class: 'btn--sm' }));
  if (opts.openFile) {
    const of = opts.openFile;
    actions.append(fileButton(of.label || 'Open file', of.accept, (f) => {
      if (!matchesAccept(f, of.accept)) { of.onError?.(`${f.name} is not a file this tool reads. It opens ${of.accept.filter((a) => a.startsWith('.')).join(', ')} files.`); return; }
      of.onFile?.(f); loadTextFile(f, setValue, of.onError);
    }));
    area.addEventListener('dragover', (e) => { e.preventDefault(); });
    area.addEventListener('drop', (e) => {
      const f = e.dataTransfer?.files?.[0];
      if (!f) return;
      e.preventDefault(); e.stopPropagation();
      of.onFile?.(f);
      loadTextFile(f, setValue, of.onError);
    });
  }
  actions.append(button('Clear', () => { setValue(''); area.focus(); }, 'ghost', { class: 'btn--sm' }));
  area.addEventListener('input', () => opts.onInput());
  const el = h('div', { class: 'field' },
    h('div', { class: 'dv-head' }, h('label', { for: area.id }, label), actions),
    area) as HTMLDivElement;
  return { el, area, actions };
}

/** A small button that opens the file picker. A real file input sits inside it (works with tests and assistive tech). */
export function fileButton(label: string, accept: string[] | undefined, onFile: (f: File) => void, multiple = false, onFiles?: (f: File[]) => void): HTMLLabelElement {
  const inp = h('input', { type: 'file', accept: acceptAttr(accept), multiple }) as HTMLInputElement;
  inp.addEventListener('change', () => {
    const list = Array.from(inp.files || []);
    inp.value = '';
    if (!list.length) return;
    if (onFiles) onFiles(list); else onFile(list[0]);
  });
  return h('label', { class: 'btn btn--ghost btn--sm dv-filebtn' }, label, inp) as HTMLLabelElement;
}

/** Max size we will read into a textarea; bigger files make the page sluggish. */
export const TEXT_FILE_LIMIT = 20_000_000;

export async function loadTextFile(f: File, setValue: (v: string) => void, onError?: (msg: string) => void) {
  if (f.size > TEXT_FILE_LIMIT) { onError?.(`${f.name} is larger than 20 MB, which is too big to edit as text here.`); return; }
  const buf = new Uint8Array(await f.arrayBuffer());
  if (looksBinary(buf)) { onError?.(`${f.name} does not look like a text file. Open a plain text file instead.`); return; }
  setValue(new TextDecoder().decode(buf));
}

/** NUL bytes in the first 8 KB means binary. */
export function looksBinary(buf: Uint8Array): boolean {
  const n = Math.min(buf.length, 8192);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}

/** Small labelled read-only line with a copy button (for single values like a hash). */
export function valueRow(label: string): { el: HTMLDivElement; set(v: string): void; value: HTMLOutputElement } {
  const value = h('output', { class: 'dv-mono', style: 'flex:1;min-width:0' }) as HTMLOutputElement;
  const copy = copyButton(() => value.textContent || '');
  const el = h('div', { class: 'row', style: 'justify-content:space-between;flex-wrap:nowrap;align-items:flex-start' },
    h('div', { class: 'stack', style: 'gap:4px;flex:1;min-width:0' }, h('span', { class: 'label' }, label), value),
    copy) as HTMLDivElement;
  value.setAttribute('aria-label', label);
  return { el, value, set(v) { value.textContent = v; copy.disabled = !v; } };
}

export { announce, field, h };

/** Download text as a file. */
export function saveText(text: string, name: string, mime = 'text/plain') {
  downloadFile(makeFile(text, name, mime));
}
