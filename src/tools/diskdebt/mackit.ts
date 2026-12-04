/**
 * Shared helpers for the Mac and AI batch (and the receipts shelf). Lives in a tool folder because tool folders are
 * the only place this batch may write; other tools import it from '../diskdebt/mackit'. Imports only the kit.
 */
import type { StatementData, ToolMeta } from '../../kit/types';
import { h, copyButton, id, announce } from '../../kit/dom';
import { downloadFile, copyImage } from '../../kit/download';
import { renderStatement, statementToPng } from '../../kit/statement';

/** The date every fact on these pages was checked against its source. */
export const CHECKED = '2 Dec 2026';

export const MAC_CSS = `
.mk-cmd { position: relative; }
.mk-cmd pre { margin: 0; font: 400 14px/1.6 var(--mono); background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; padding: 12px 92px 12px 14px; white-space: pre-wrap; word-break: break-word; overflow-x: auto; }
.mk-cmd .btn { position: absolute; top: 6px; right: 6px; }
.mk-cmd__label { font: 500 13px/1.3 var(--mono); color: var(--muted); margin-bottom: 6px; }
.mk-tabs [role=tablist] { display: flex; flex-wrap: wrap; gap: 0; border-bottom: 1px solid var(--rule); margin-bottom: 12px; }
.mk-tabs [role=tab] { min-height: 44px; padding: 0 14px; border: 0; background: transparent; color: var(--ink-2); font: 500 14px/1 var(--mono); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; }
.mk-tabs [role=tab][aria-selected=true] { color: var(--ink); border-bottom-color: var(--amber); }
.mk-tabs [role=tab]:hover { color: var(--ink); }
.mk-src { font-size: 13px; color: var(--muted); }
.mk-src ul { margin: 6px 0 0; padding-left: 18px; }
.mk-src li { margin: 2px 0; }
.mk-h2 { font-size: 22px; letter-spacing: -0.01em; }
.mk-h3 { font-size: 17px; letter-spacing: -0.005em; }
.mk-prose { display: flex; flex-direction: column; gap: 10px; max-width: 72ch; color: var(--ink-2); }
.mk-prose code, .mk-code { font: 400 0.92em/1.4 var(--mono); background: var(--paper-2); border: 1px solid var(--rule); border-radius: 4px; padding: 0 4px; word-break: break-word; }
.mk-tag { display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 4px; font: 600 11px/1.2 var(--mono); letter-spacing: 0.06em; text-transform: uppercase; white-space: nowrap; }
.mk-tag--safe { background: var(--ok-soft); color: var(--ok); }
.mk-tag--look { background: var(--amber-soft); color: var(--amber-text); }
.mk-tag--keep { background: var(--err-soft); color: var(--err); }
.mk-tag--info { background: var(--paper-2); color: var(--ink-2); border: 1px solid var(--rule); }
.mk-bar { height: 10px; background: var(--paper-2); border: 1px solid var(--rule); border-radius: 999px; overflow: hidden; }
.mk-bar > span { display: block; height: 100%; background: var(--ink); }
.mk-bar > span.is-hot { background: var(--amber); }
.mk-stwrap { display: flex; flex-wrap: wrap; gap: 28px; align-items: center; padding: 28px; background: var(--paper-2); border-radius: var(--radius); }
.mk-stwrap .statement { transform: rotate(-0.6deg); }
@media (max-width: 560px) { .mk-stwrap { padding: 18px 14px; } }
.mk-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.mk-item { display: flex; flex-direction: column; gap: 6px; padding: 14px 16px; background: var(--card); border: 1px solid var(--rule); border-radius: 8px; }
.mk-item__head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; }
.mk-item__title { font-weight: 600; }
.mk-hidden-input { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
`;

/** One scoped <style> per tool: the shared mac look plus the tool's own rules. */
export function css(key: string, text = ''): HTMLStyleElement {
  return h('style', { dataset: { macCss: key } }, MAC_CSS + text);
}

/** A copyable command block. */
export function cmdBlock(command: string, label?: string): HTMLDivElement {
  const pre = h('pre', { tabindex: '0', 'aria-label': label ? `${label} command` : 'Command' }, h('code', null, command));
  return h('div', { class: 'mk-cmd' }, label ? h('p', { class: 'mk-cmd__label' }, label) : null,
    h('div', { style: 'position:relative' }, pre, copyButton(() => command))) as HTMLDivElement;
}

/** Live-updating command block. */
export function liveCmd(label: string): { el: HTMLDivElement; set(text: string): void; get(): string } {
  let text = '';
  const code = h('code');
  const pre = h('pre', { tabindex: '0', 'aria-label': label }, code);
  const el = h('div', { class: 'mk-cmd' }, h('p', { class: 'mk-cmd__label' }, label),
    h('div', { style: 'position:relative' }, pre, copyButton(() => text))) as HTMLDivElement;
  return { el, set(t) { text = t; code.textContent = t; }, get: () => text };
}

export interface Source { label: string; href?: string }

/** "Sources, checked 2 Dec 2026" with links. */
export function sources(list: Source[], date = CHECKED): HTMLElement {
  return h('div', { class: 'mk-src' }, h('p', null, `Sources, checked ${date}:`),
    h('ul', null, list.map((s) => h('li', null, s.href ? h('a', { href: s.href, rel: 'noopener', target: '_blank' }, s.label) : s.label))));
}

/** Accessible tabs (arrow keys move between tabs). */
export function tabs(label: string, items: { label: string; content: Node }[], onChange?: (i: number) => void): HTMLDivElement {
  const base = id('tabs');
  const list = h('div', { role: 'tablist', 'aria-label': label });
  const panels: HTMLElement[] = [];
  const btns: HTMLButtonElement[] = [];
  const select = (i: number, focus = false) => {
    btns.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; });
    panels.forEach((p, j) => { p.hidden = i !== j; });
    if (focus) btns[i].focus();
    onChange?.(i);
  };
  items.forEach((it, i) => {
    const b = h('button', { type: 'button', role: 'tab', id: `${base}-t${i}`, 'aria-controls': `${base}-p${i}`, onclick: () => select(i) }, it.label);
    b.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); select((i + 1) % items.length, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); select((i - 1 + items.length) % items.length, true); }
    });
    btns.push(b); list.append(b);
    panels.push(h('div', { role: 'tabpanel', id: `${base}-p${i}`, 'aria-labelledby': `${base}-t${i}` }, it.content));
  });
  select(0);
  return h('div', { class: 'mk-tabs' }, list, panels) as HTMLDivElement;
}

/** Tag for safety levels in explainers. */
export function tag(kind: 'safe' | 'look' | 'keep' | 'info', text: string): HTMLSpanElement {
  return h('span', { class: `mk-tag mk-tag--${kind}` }, text);
}

/**
 * Print a statement into `slot` with Save image, Copy image and Post on X, like the kit's statement area, plus a
 * SAMPLE stamp and a custom post text (the kit's ctx.statement does not take these yet).
 */
export function presentStatement(slot: HTMLElement, data: StatementData, meta: Pick<ToolMeta, 'name' | 'slug'>,
  opts: { sample?: boolean; postText?: string; blurb?: string; headline?: string; extra?: Node } = {}): void {
  const fig = renderStatement(data, meta, { sample: opts.sample });
  const status = h('span', { class: 'muted', role: 'status', style: 'font-size:13px' });
  const png = () => statementToPng(data, meta, { sample: opts.sample, headline: opts.headline });
  const save = h('button', { type: 'button', class: 'btn btn--ghost btn--sm', onclick: async () => {
    downloadFile(new File([await png()], `${meta.slug}-statement${opts.sample ? '-sample' : ''}.png`, { type: 'image/png' }));
  } }, 'Save image');
  const copy = h('button', { type: 'button', class: 'btn btn--ghost btn--sm', onclick: async () => {
    const ok = await copyImage(await png()); status.textContent = ok ? 'Image copied' : 'Copying images is not supported here. Use Save image.';
  } }, 'Copy image');
  const text = opts.postText || `${data.title}. Made on HelpyTools, right in my browser. Nothing uploaded.`;
  const post = h('a', { class: 'btn btn--ghost btn--sm', target: '_blank', rel: 'noopener', href: `https://x.com/intent/post?text=${encodeURIComponent(text)}` }, 'Post on X');
  slot.hidden = false;
  slot.replaceChildren(h('div', { class: 'mk-stwrap' }, fig, h('div', { class: 'stack', style: 'gap:8px' },
    h('p', { class: 'label' }, opts.sample ? 'Sample statement' : 'Your statement'),
    h('p', { class: 'muted', style: 'font-size:14px;max-width:34ch' }, opts.blurb || 'A receipt of what just happened on your device. Save it, or post it with your own words.'),
    h('div', { class: 'row' }, save, copy, post), status, opts.extra || null)));
  announce(`${data.title} printed.`);
}

/** True when the browser has the File System Access directory picker (Chrome and Edge). */
export const hasDirPicker = () => typeof (globalThis as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';

export type PickedFolder =
  | { kind: 'handle'; name: string; handle: unknown }
  | { kind: 'files'; name: string; files: File[] };

/**
 * A "Choose a folder" control. Uses showDirectoryPicker where it exists, otherwise a classic
 * <input webkitdirectory> (always present, visually hidden, so tests and keyboard users can reach it).
 */
export function folderPicker(opts: { label?: string; onPick(p: PickedFolder): void; onError(msg: string): void; variant?: '' | 'ghost' }): { el: HTMLElement; input: HTMLInputElement } {
  const inp = h('input', { type: 'file', class: 'mk-hidden-input', tabindex: '-1', 'aria-label': 'Choose a folder (classic picker)' }) as HTMLInputElement;
  (inp as HTMLInputElement & { webkitdirectory: boolean }).webkitdirectory = true;
  inp.multiple = true;
  inp.addEventListener('change', () => {
    const files = Array.from(inp.files || []);
    inp.value = '';
    if (!files.length) { opts.onError('That folder is empty, or the browser could not list it.'); return; }
    const rel = (files[0] as File & { webkitRelativePath?: string }).webkitRelativePath || files[0].name;
    opts.onPick({ kind: 'files', name: rel.split('/')[0] || 'folder', files });
  });
  const btn = h('button', { type: 'button', class: `btn${opts.variant ? ` btn--${opts.variant}` : ''}`, onclick: async () => {
    if (!hasDirPicker()) { inp.click(); return; }
    try {
      const handle = await (globalThis as unknown as { showDirectoryPicker(o: unknown): Promise<{ name: string }> }).showDirectoryPicker({ mode: 'read' });
      opts.onPick({ kind: 'handle', name: handle.name, handle });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      opts.onError(e instanceof Error ? `The folder could not be opened: ${e.message}` : 'The folder could not be opened.');
    }
  } }, opts.label || 'Choose a folder');
  return { el: h('span', { style: 'position:relative;display:inline-flex' }, btn, inp), input: inp };
}

/** Rough token estimate: about 4 characters per token for English prose. Always labelled as an estimate. */
export const estimateTokens = (text: string) => Math.ceil(text.length / 4);

/** Read localStorage safely. */
export function loadJson<T>(key: string, fallback: T): T {
  try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; }
}
export function saveJson(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

/** The line the disk tools show for the coming cleaner (never named). */
export const CLEANER_LINE = 'A careful cleaner for developers is coming.';

export interface GuideItem {
  id: string;
  title: string;
  path?: string;
  level: 'safe' | 'look' | 'keep' | 'info';
  levelText: string;
  body: (string | Node)[];
  /** Commands that only look (du, ls, list). */
  measure: string[];
  /** Commands that change things, shown in the second mode. Comments start with #. */
  act: string[];
  checked?: boolean;
}

/**
 * Explainer cards with a checkbox each, plus a live command builder with two modes ("Measure" and an action
 * mode). The page never runs anything; it only builds text to copy.
 */
export function commandGuide(opts: { items: GuideItem[]; actLabel: string; actPreamble: string[]; measurePreamble?: string[]; listLabel: string }): HTMLElement {
  const chosen = new Set(opts.items.filter((i) => i.checked !== false).map((i) => i.id));
  let mode: 'measure' | 'act' = 'measure';
  const out = liveCmd('Your commands');
  const render = () => {
    const picked = opts.items.filter((i) => chosen.has(i.id));
    if (!picked.length) { out.set('# Tick at least one item above.'); return; }
    const lines: string[] = [];
    const pre = mode === 'measure' ? (opts.measurePreamble || []) : opts.actPreamble;
    lines.push(...pre);
    for (const it of picked) {
      const cmds = mode === 'measure' ? it.measure : it.act;
      if (!cmds.length) continue;
      if (lines.length) lines.push('');
      lines.push(`# ${it.title}`, ...cmds);
    }
    out.set(lines.join('\n'));
  };
  const cards = h('ul', { class: 'mk-list', 'aria-label': opts.listLabel }, opts.items.map((it) => {
    const box = h('input', { type: 'checkbox', id: id('gi'), 'data-item': it.id }) as HTMLInputElement;
    box.checked = chosen.has(it.id);
    box.addEventListener('change', () => { if (box.checked) chosen.add(it.id); else chosen.delete(it.id); render(); });
    return h('li', { class: 'mk-item' },
      h('div', { class: 'mk-item__head' },
        h('label', { class: 'check', for: box.id, style: 'min-height:36px' }, box, h('span', { class: 'mk-item__title' }, it.title)),
        tag(it.level, it.levelText)),
      it.path ? h('p', null, h('code', { class: 'mk-code' }, it.path)) : null,
      h('div', { class: 'mk-prose', style: 'font-size:15px' }, it.body.map((b) => (typeof b === 'string' ? h('p', null, b) : b))));
  }));
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Command type' });
  const mk = (value: 'measure' | 'act', label: string) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(mode === value), onclick: () => {
      mode = value; seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); render();
    } }, label);
    return b;
  };
  seg.append(mk('measure', 'Measure'), mk('act', opts.actLabel));
  render();
  return h('div', { class: 'stack', style: 'gap:18px' }, cards,
    h('section', { class: 'panel stack', 'aria-label': 'Command builder' },
      h('div', { class: 'row', style: 'justify-content:space-between' }, h('p', { class: 'mk-h3', style: 'font-weight:600' }, 'Command builder'), seg),
      h('p', { class: 'muted', style: 'font-size:14px' }, 'Tick items above, then copy the commands into Terminal. This page runs nothing on your Mac.'),
      out.el));
}

export function prose(...parts: (string | Node)[]): HTMLElement {
  return h('div', { class: 'mk-prose' }, parts.map((p) => (typeof p === 'string' ? h('p', null, p) : p)));
}

/** Inline code. */
export const code = (t: string) => h('code', null, t);
/** A paragraph mixing text and inline code: p('Run ', code('du'), ' first.'). */
export const p = (...parts: (string | Node)[]) => h('p', null, ...parts);
