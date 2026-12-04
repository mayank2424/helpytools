/**
 * Tiny DOM helpers so 180 tools look and behave the same without a framework.
 * Every widget here is keyboard operable and labelled.
 */
import { acceptAttr, matchesAccept } from './files';
import { fileThumb, kindOfType, kindWord, type FileKind } from './thumb';
import { formatBytes } from './format';

type Attrs = Record<string, unknown> & { class?: string; style?: string; dataset?: Record<string, string> };
type Child = Node | string | number | null | undefined | false | Child[];

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Attrs | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = String(v);
      else if (k === 'style') el.setAttribute('style', String(v));
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
      else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  append(el, children);
  return el;
}

function append(el: Node, children: Child[]) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

let uid = 0;
export const id = (prefix = 'fn') => `${prefix}-${++uid}`;

/** Labelled form field wrapper. */
export function field(label: string, control: HTMLElement, hint?: string): HTMLDivElement {
  const cid = control.id || id('f');
  control.id = cid;
  const hintEl = hint ? h('p', { class: 'muted', style: 'font-size:13px', id: `${cid}-hint` }, hint) : null;
  if (hintEl) control.setAttribute('aria-describedby', hintEl.id);
  return h('div', { class: 'field' }, h('label', { for: cid }, label), control, hintEl);
}

export function button(label: string, onClick: (e: MouseEvent) => void, variant: '' | 'ghost' | 'amber' = '', extra: Attrs = {}): HTMLButtonElement {
  const cls = `btn${variant ? ` btn--${variant}` : ''}${extra.class ? ` ${extra.class}` : ''}`;
  return h('button', { ...extra, type: 'button', class: cls, onclick: onClick }, label);
}

export function select(options: (string | { value: string; label: string })[], value?: string, onChange?: (v: string) => void): HTMLSelectElement {
  const s = h('select', { class: 'select' }, options.map((o) => {
    const opt = typeof o === 'string' ? { value: o, label: o } : o;
    return h('option', { value: opt.value }, opt.label);
  }));
  if (value !== undefined) s.value = value;
  if (onChange) s.addEventListener('change', () => onChange(s.value));
  return s;
}

export function input(attrs: Attrs = {}): HTMLInputElement {
  return h('input', { class: 'input', ...attrs });
}

export function textarea(attrs: Attrs = {}): HTMLTextAreaElement {
  return h('textarea', { class: 'textarea', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', ...attrs });
}

export function checkbox(label: string, checked = false, onChange?: (v: boolean) => void): HTMLLabelElement & { input: HTMLInputElement } {
  const i = h('input', { type: 'checkbox' }) as HTMLInputElement;
  i.checked = checked;
  if (onChange) i.addEventListener('change', () => onChange(i.checked));
  const l = h('label', { class: 'check' }, i, h('span', null, label)) as HTMLLabelElement & { input: HTMLInputElement };
  l.input = i;
  return l;
}

/** Segmented control (single choice), uses aria-pressed buttons. */
export function segmented(label: string, options: { value: string; label: string }[], value: string, onChange: (v: string) => void): HTMLDivElement & { value: string } {
  const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': label }) as HTMLDivElement & { value: string };
  wrap.value = value;
  const btns = options.map((o) => h('button', { type: 'button', 'aria-pressed': String(o.value === value), onclick: () => {
    wrap.value = o.value;
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i].value === o.value)));
    onChange(o.value);
  } }, o.label));
  btns.forEach((b) => wrap.appendChild(b));
  return wrap;
}

export function range(min: number, max: number, step: number, value: number, onInput: (v: number) => void): HTMLInputElement {
  const r = h('input', { type: 'range', min: String(min), max: String(max), step: String(step) }) as HTMLInputElement;
  r.value = String(value);
  r.addEventListener('input', () => onInput(Number(r.value)));
  return r;
}

/** The shared HelpyTools loader (same markup as components/Loader.astro). Use it whenever a tool waits on code or data. */
export function loader(name: string, fine = 'Runs on this device. Nothing is uploaded.'): HTMLDivElement {
  return h('div', { class: 'fnload', role: 'status', 'aria-live': 'polite' },
    h('span', { class: 'fnload__keys', 'aria-hidden': 'true' }, ...['F1', 'F2', 'F3', 'F4'].map((k) => h('span', null, k))),
    h('span', { class: 'fnload__label' }, 'Loading ', h('strong', null, name)),
    fine ? h('span', { class: 'fnload__fine' }, fine) : null);
}

/** Progress bar with label and percentage. */
export function progress(): { el: HTMLDivElement; set(p: number, label?: string): void; busy(label?: string): void; hide(): void } {
  const fill = h('span');
  const bar = h('div', { class: 'progress__bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, fill);
  const lab = h('span', null, '');
  const pct = h('span', null, '');
  const el = h('div', { class: 'progress', hidden: true }, h('div', { class: 'progress__label' }, lab, pct), bar);
  return {
    el,
    set(p, label) {
      el.hidden = false; bar.removeAttribute('data-indeterminate');
      const v = Math.max(0, Math.min(1, p));
      fill.style.width = `${v * 100}%`; bar.setAttribute('aria-valuenow', String(Math.round(v * 100)));
      pct.textContent = `${Math.round(v * 100)}%`; if (label !== undefined) lab.textContent = label;
    },
    busy(label) { el.hidden = false; bar.setAttribute('data-indeterminate', ''); pct.textContent = ''; bar.removeAttribute('aria-valuenow'); lab.textContent = label || 'Working'; },
    hide() { el.hidden = true; },
  };
}

export interface DropOptions {
  accept?: string[];
  multiple?: boolean;
  /** Main line, e.g. "Drop PDFs here". */
  label?: string;
  /** Second line, e.g. "or choose files. Nothing is uploaded." */
  hint?: string;
  onFiles(files: File[]): void;
  /** Called with files that did not match `accept`. */
  onReject?(files: File[]): void;
}

/**
 * The drop zone: click, keyboard (Enter or Space), drag and drop, and paste all feed `onFiles`.
 * A real <input type=file> is inside, so it works with assistive tech and in tests.
 */
export function dropZone(opts: DropOptions): HTMLDivElement & { input: HTMLInputElement } {
  const inp = h('input', { type: 'file', class: 'drop__input', accept: acceptAttr(opts.accept), multiple: !!opts.multiple, 'aria-label': opts.label || 'Choose files' }) as HTMLInputElement;
  const take = (list: File[]) => {
    const ok = list.filter((f) => matchesAccept(f, opts.accept));
    const bad = list.filter((f) => !matchesAccept(f, opts.accept));
    if (bad.length) opts.onReject?.(bad);
    const use = opts.multiple ? ok : ok.slice(0, 1);
    if (use.length) { showPreview(use); opts.onFiles(use); }
  };
  // A row of small previews pops in after a drop or pick, so you can see what went in.
  // Visual only: the tool's own file list carries the names for screen readers, so text here comes from CSS.
  const preview = h('div', { class: 'drop__preview', 'aria-hidden': 'true', hidden: true });
  const showPreview = (files: File[]) => {
    const MAX = 6;
    preview.hidden = false;
    preview.replaceChildren(
      h('span', { class: 'drop__plabel', 'data-t': files.length === 1 ? 'Added' : `Added ${files.length} files` }),
      ...files.slice(0, MAX).map((f, i) => h('span', { class: 'drop__pitem', style: `--i:${i}` }, fileThumb(f), h('span', { class: 'drop__pname', 'data-t': f.name }))),
      files.length > MAX ? h('span', { class: 'drop__pmore', 'data-t': `+${files.length - MAX}` }) : '',
    );
    zone.classList.add('has-preview');
  };
  inp.addEventListener('change', () => { take(Array.from(inp.files || [])); inp.value = ''; });
  const zone = h('div', { class: 'drop', 'data-drop': '' },
    h('div', { class: 'drop__icon', 'aria-hidden': 'true' }, h('span', { class: 'key' }, '↓')),
    h('p', { class: 'drop__label' }, opts.label || (opts.multiple ? 'Drop files here' : 'Drop a file here')),
    h('p', { class: 'drop__hint' }, opts.hint || 'or click to choose. Nothing is uploaded.'),
    preview,
    inp,
  ) as HTMLDivElement & { input: HTMLInputElement };
  zone.input = inp;
  const labelEl = zone.querySelector<HTMLElement>('.drop__label')!;
  const restLabel = labelEl.textContent || '';
  // While dragging, the browser only tells us how many files and their types, so say that.
  const dragInfo = (e: DragEvent) => {
    const items = Array.from(e.dataTransfer?.items || []).filter((it) => it.kind === 'file');
    if (!items.length) return;
    const n = opts.multiple ? items.length : 1;
    const kinds = items.map((it) => kindOfType(it.type)) as FileKind[];
    labelEl.textContent = `Release to add ${kindWord(kinds, n)}`;
  };
  const over = (on: boolean) => { zone.classList.toggle('is-over', on); if (!on) labelEl.textContent = restLabel; };
  zone.addEventListener('dragenter', (e) => { e.preventDefault(); over(true); dragInfo(e); });
  zone.addEventListener('dragover', (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; if (!zone.classList.contains('is-over')) dragInfo(e); over(true); });
  zone.addEventListener('dragleave', (e) => { if (!zone.contains(e.relatedTarget as Node)) over(false); });
  zone.addEventListener('drop', (e) => { e.preventDefault(); over(false); take(Array.from(e.dataTransfer?.files || [])); });
  // Paste anywhere on the page while the zone is visible.
  const onPaste = (e: ClipboardEvent) => {
    if (!zone.isConnected) { document.removeEventListener('paste', onPaste); return; }
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const files = Array.from(e.clipboardData?.files || []);
    if (files.length) { e.preventDefault(); take(files); }
  };
  document.addEventListener('paste', onPaste);
  return zone;
}

/** A list of chosen files with sizes and remove buttons. */
export function fileList(files: File[], onRemove?: (index: number) => void): HTMLUListElement {
  return h('ul', { class: 'files', 'aria-label': 'Chosen files' }, files.map((f, i) => h('li', { class: 'files__item' },
    fileThumb(f, 'sm'),
    h('span', { class: 'files__name', title: f.name }, f.name),
    h('span', { class: 'files__size' }, formatBytes(f.size)),
    onRemove ? h('button', { type: 'button', class: 'files__remove', 'aria-label': `Remove ${f.name}`, onclick: () => onRemove(i) }, '×') : null,
  )));
}

/** Copy button with feedback. */
export function copyButton(getText: () => string, label = 'Copy'): HTMLButtonElement {
  const b = button(label, async () => {
    const { copyText } = await import('./download');
    const ok = await copyText(getText());
    b.textContent = ok ? 'Copied' : 'Press ⌘C to copy';
    setTimeout(() => (b.textContent = label), 1400);
  }, 'ghost', { class: 'btn--sm' });
  return b;
}

/** Live region for polite announcements to screen readers. */
export function announce(msg: string): void {
  const el = document.getElementById('fn-live');
  if (el) { el.textContent = ''; setTimeout(() => (el.textContent = msg), 30); }
}

/** Debounce for live-updating text tools. */
export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms = 120): (...a: A) => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...a: A) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/** Object URL that is revoked when replaced. */
export function objectUrlSlot() {
  let url: string | null = null;
  return (blob: Blob | null) => { if (url) URL.revokeObjectURL(url); url = blob ? URL.createObjectURL(blob) : null; return url || ''; };
}
