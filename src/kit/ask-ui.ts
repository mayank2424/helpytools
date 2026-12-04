/** Ask Helpy, the chat panel: messages, file drop and attach, and tool suggestions that carry your files along. */
import { h } from './dom';
import { formatBytes } from './format';
import { loadIndex } from './index-client';
import { trayAdd, setHandoff } from './tray';
import { stepUrl } from './chain';
import { suggest, packFor, roleFor, asksForToolkit } from './ask-logic';
import { QUICK_ACTIONS, TOP_BY_CATEGORY } from '../data/featured';
import type { ClientTool } from '../tools/registry';

const PRIORITY = [...new Set([...QUICK_ACTIONS, ...Object.values(TOP_BY_CATEGORY).flat()])];
const CAT: Record<string, string> = { pdf: 'PDF', image: 'Images', video: 'Video', audio: 'Audio', text: 'Text', ai: 'AI', dev: 'Developer', security: 'Security', social: 'Social', everyday: 'Everyday', mac: 'Mac', receipts: 'Receipts' };
let ready = false;
let files: File[] = [];

const panel = () => document.querySelector<HTMLElement>('[data-ask]')!;

function say(who: 'me' | 'helpy', ...kids: (Node | string)[]) {
  const log = panel().querySelector<HTMLElement>('[data-ask-log]')!;
  log.append(h('div', { class: `ask__msg ask__msg--${who}` }, ...kids));
  log.scrollTop = log.scrollHeight;
}

async function open(url: string) {
  if (files.length) { try { setHandoff((await trayAdd(files, 'ask')).map((i) => i.id)); } catch (e) { console.warn(e); } }
  location.href = url;
}

function toolButton(t: ClientTool) {
  const a = h('a', { class: 'ask__tool', href: `/${t.s}`, style: `--c: var(--cat-${t.c}); --c-soft: var(--cat-${t.c}-soft)` },
    h('span', { class: 'ask__tname' }, t.n), h('span', { class: 'ask__tcat' }, CAT[t.c] || t.c), h('span', { class: 'ask__tdesc' }, t.d));
  a.addEventListener('click', (e) => { e.preventDefault(); void open(`/${t.s}`); });
  return a;
}

function renderFiles() {
  const box = panel().querySelector<HTMLElement>('[data-ask-files]')!;
  box.hidden = !files.length;
  box.replaceChildren(...files.map((f, i) => {
    const x = h('button', { type: 'button', 'aria-label': `Remove ${f.name}` }, '×');
    x.addEventListener('click', () => { files.splice(i, 1); renderFiles(); });
    return h('span', { class: 'ask__chip' }, `${f.name} · ${formatBytes(f.size)}`, x);
  }));
}

async function answer(text: string) {
  let tools: ClientTool[] = [];
  try { tools = await loadIndex(); } catch { say('helpy', 'I could not load the tool list. Check your connection once, then I work offline.'); return; }
  const role = !files.length ? roleFor(text) : null;
  if (role && asksForToolkit(text)) {
    const url = `/for/${role.id}`;
    const top = role.top.slice(0, 3).map((s) => tools.find((t) => t.s === s)).filter((t): t is ClientTool => !!t);
    say('helpy', h('p', null, `There is a whole toolkit for ${role.plural}. ${role.headline}`),
      h('a', { class: 'ask__pack', href: url }, h('strong', null, `Open the toolkit for ${role.plural}`), h('span', null, role.jobs.map((j) => j.title).join(' · '))),
      h('div', { class: 'ask__tools' }, ...top.map(toolButton)));
    return;
  }
  const found = suggest(text, tools, { files, priority: PRIORITY, limit: 4 });
  const pack = packFor(text);
  const what = files.length ? `${files.length === 1 ? 'that file' : `those ${files.length} files`}` : '';
  if (!found.length && !pack) {
    say('helpy', files.length ? `I could not find a tool for ${what} and those words. Try words like compress, convert, merge or crop.` : 'I am not sure which tool fits. Try words like compress, convert, merge, crop or count, or drop a file here.');
    return;
  }
  const parts: Node[] = [h('p', null, found.length ? (files.length ? `These can open ${what}:` : 'These should do it:') : 'This pack does it in steps:')];
  if (found.length) parts.push(h('div', { class: 'ask__tools' }, ...found.map(toolButton)));
  if (pack) {
    const url = stepUrl(pack.steps, 0);
    const a = h('a', { class: 'ask__pack', href: url }, h('strong', null, pack.title), h('span', null, `${pack.steps.length} steps: ${pack.blurb}`));
    a.addEventListener('click', (e) => { e.preventDefault(); void open(url); });
    if (found.length) parts.push(h('p', null, 'Or run a student pack:'));
    parts.push(a);
  }
  if (files.length) parts.push(h('p', { class: 'ask__fine' }, 'Your files go along to the tool you pick.'));
  say('helpy', ...parts);
}

function setup() {
  const p = panel();
  const form = p.querySelector<HTMLFormElement>('[data-ask-form]')!;
  const q = p.querySelector<HTMLInputElement>('[data-ask-q]')!;
  const pick = p.querySelector<HTMLInputElement>('[data-ask-input]')!;
  say('helpy', h('p', null, 'Hi, I am Helpy. Tell me what you need, like “make this PDF smaller” or “photo for a form”, or drop a file here and I will suggest the right tool.'));
  const add = (list: FileList | File[]) => {
    const fresh = Array.from(list).slice(0, 20);
    if (!fresh.length) return;
    files = [...files, ...fresh].slice(0, 20);
    renderFiles();
    say('me', h('p', null, fresh.length === 1 ? `Dropped ${fresh[0].name}` : `Dropped ${fresh.length} files`));
    void answer(q.value.trim());
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = q.value.trim();
    if (!text && !files.length) return;
    if (text) say('me', h('p', null, text));
    q.value = '';
    void answer(text);
  });
  pick.addEventListener('change', () => { if (pick.files) add(pick.files); pick.value = ''; });
  let depth = 0;
  p.addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { depth++; p.classList.add('is-over'); } });
  p.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) p.classList.remove('is-over'); });
  p.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  p.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); depth = 0; p.classList.remove('is-over'); if (e.dataTransfer?.files) add(e.dataTransfer.files); });
  p.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggleAsk(false); });
}

export function toggleAsk(force?: boolean) {
  const p = panel();
  if (!p) return;
  if (!ready) { setup(); ready = true; }
  const show = force ?? p.hidden;
  p.hidden = !show;
  document.querySelectorAll<HTMLElement>('[data-ask-toggle]').forEach((b) => { if (!p.contains(b)) b.setAttribute('aria-expanded', String(show)); });
  if (show) p.querySelector<HTMLInputElement>('[data-ask-q]')?.focus();
  else (document.querySelector<HTMLElement>('.topbar [data-ask-toggle], .mbar [data-ask-toggle]'))?.focus();
}
