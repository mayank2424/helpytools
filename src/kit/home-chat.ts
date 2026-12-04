/**
 * Home page chat (components/HomeChat.astro). Offline: words and dropped files are matched against the tool list by
 * kit/ask-logic.ts. Live matches show under the box as you type; sending starts a conversation with tool cards,
 * a student pack when one fits, and quick replies. Files you add go along to the tool you open.
 */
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
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initHomeChat(): void {
  const root = document.querySelector<HTMLElement>('[data-chat]');
  if (!root) return;
  const form = root.querySelector<HTMLFormElement>('[data-chat-form]')!;
  const q = root.querySelector<HTMLTextAreaElement>('[data-chat-q]')!;
  const send = root.querySelector<HTMLButtonElement>('[data-chat-send]')!;
  const pick = root.querySelector<HTMLInputElement>('[data-chat-input]')!;
  const thread = root.querySelector<HTMLElement>('[data-chat-thread]')!;
  const log = root.querySelector<HTMLElement>('[data-chat-log]')!;
  const chips = root.querySelector<HTMLElement>('[data-chat-files]')!;
  const live = root.querySelector<HTMLElement>('[data-chat-live]')!;
  const avatar = root.querySelector<HTMLTemplateElement>('[data-chat-avatar]');
  let files: File[] = [];
  let tools: ClientTool[] | null = null;
  let busy = false;

  const index = async () => (tools ??= await loadIndex());
  const sync = () => { send.disabled = !q.value.trim() && !files.length; };
  const grow = () => { q.style.height = 'auto'; q.style.height = `${Math.min(q.scrollHeight, 200)}px`; };

  // Rotating example in the empty box.
  let hints: string[] = [];
  try { hints = JSON.parse(q.dataset.hints || '[]'); } catch { /* keep none */ }
  let hi = 0;
  if (hints.length > 1 && !reduced()) setInterval(() => { if (!q.value && document.activeElement !== q) q.placeholder = hints[++hi % hints.length]; }, 3200);

  async function open(url: string) {
    if (files.length) { try { setHandoff((await trayAdd(files, 'ask')).map((i) => i.id)); } catch (e) { console.warn(e); } }
    location.href = url;
  }
  const opener = (el: HTMLAnchorElement, url: string) => { el.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); void open(url); }); return el; };
  const tint = (c: string) => `--c: var(--cat-${c}); --c-soft: var(--cat-${c}-soft)`;

  function toolCard(t: ClientTool) {
    return opener(h('a', { class: 'hchat__card', href: `/${t.s}`, style: tint(t.c) },
      h('span', { class: 'hchat__cardtop' }, h('span', { class: 'hchat__dot', 'aria-hidden': 'true' }), h('span', { class: 'hchat__cardcat' }, CAT[t.c] || t.c)),
      h('span', { class: 'hchat__cardname' }, t.n),
      h('span', { class: 'hchat__carddesc' }, t.d),
      h('span', { class: 'hchat__cardgo' }, 'Open', h('span', { 'aria-hidden': 'true' }, ' →'))) as HTMLAnchorElement, `/${t.s}`);
  }

  function say(who: 'me' | 'helpy', ...kids: Node[]) {
    thread.hidden = false;
    root!.classList.add('is-chatting');
    const row = h('div', { class: `hchat__msg hchat__msg--${who}` });
    if (who === 'helpy' && avatar) row.append(h('span', { class: 'hchat__av', 'aria-hidden': 'true' }, avatar.content.cloneNode(true)));
    row.append(h('div', { class: 'hchat__bubble' }, ...kids));
    log.append(row);
    log.scrollTo({ top: log.scrollHeight, behavior: reduced() ? 'auto' : 'smooth' });
    return row;
  }

  function replies(list: [string, () => void][]) {
    return h('div', { class: 'hchat__replies' }, ...list.map(([label, fn]) => {
      const b = h('button', { type: 'button', class: 'hchat__reply' }, label);
      b.addEventListener('click', fn);
      return b;
    }));
  }

  async function answer(text: string, limit = 4) {
    busy = true;
    const dots = say('helpy', h('span', { class: 'hchat__typing', 'aria-label': 'Helpy is thinking' }, h('i'), h('i'), h('i')));
    let all: ClientTool[] = [];
    try { all = await index(); } catch { dots.remove(); say('helpy', h('p', null, 'I could not load the tool list. Check your connection once, then I work offline.')); busy = false; return; }
    if (!reduced()) await new Promise((r) => setTimeout(r, 420));
    dots.remove();
    // "I am a designer" or "tools for filmmakers": hand over that profession's toolkit.
    const role = !files.length && limit === 4 ? roleFor(text) : null;
    if (role && asksForToolkit(text)) {
      const top = role.top.slice(0, 4).map((s) => all.find((t) => t.s === s)).filter((t): t is ClientTool => !!t);
      const url = `/for/${role.id}`;
      say('helpy', h('p', null, `There is a whole toolkit for ${role.plural}. ${role.headline}`),
        opener(h('a', { class: 'hchat__pack', href: url }, h('span', { class: 'hchat__packtag' }, 'Toolkit'), h('strong', null, `Open the toolkit for ${role.plural}`), h('span', null, role.jobs.map((j) => j.title).join(' · '))) as HTMLAnchorElement, url),
        h('p', null, 'Popular with them:'), h('div', { class: 'hchat__cards' }, ...top.map(toolCard)),
        replies([['Ask something else', () => { q.focus(); }], ['See all toolkits', () => { location.href = '/for'; }]]));
      busy = false;
      return;
    }
    const found = suggest(text, all, { files, priority: PRIORITY, limit: limit + 1 });
    const more = found.length > limit;
    const shown = found.slice(0, limit);
    const pack = limit === 4 ? packFor(text) : null;
    const what = files.length === 1 ? `your ${files[0].name.split('.').pop()?.toUpperCase() || ''} file`.replace('  ', ' ') : `those ${files.length} files`;
    const again = (): [string, () => void] => ['Ask something else', () => { q.focus(); }];
    const browse: [string, () => void] = ['Search all tools', () => { void import('./palette').then((m) => m.openPalette(text)); }];
    if (!shown.length && !pack) {
      say('helpy', h('p', null, files.length
        ? `I could not find a tool for ${what}${text ? ' and those words' : ''}. Try words like compress, convert, merge or crop.`
        : 'I am not sure which tool fits that. Try words like compress, convert, merge, crop or count, or drop a file here.'),
        replies([browse, ...(files.length ? [['Remove files', () => { files = []; renderFiles(); }] as [string, () => void]] : [])]));
      busy = false;
      return;
    }
    const kids: Node[] = [h('p', null, shown.length ? (files.length ? `Here is what I can do with ${what}:` : shown.length === 1 ? 'This one does it:' : 'These should do it. The first is the best fit:') : 'This pack does it in steps:')];
    if (shown.length) kids.push(h('div', { class: 'hchat__cards' }, ...shown.map(toolCard)));
    if (pack) {
      const url = stepUrl(pack.steps, 0);
      if (shown.length) kids.push(h('p', null, 'Or do the whole job in steps:'));
      kids.push(opener(h('a', { class: 'hchat__pack', href: url }, h('span', { class: 'hchat__packtag' }, `${pack.steps.length} step pack`), h('strong', null, pack.title), h('span', null, pack.blurb)) as HTMLAnchorElement, url));
    }
    if (files.length) kids.push(h('p', { class: 'hchat__fine' }, 'Your files go along to the tool you pick. Nothing is uploaded.'));
    const quick: [string, () => void][] = [];
    if (more) quick.push(['Show more tools', () => { say('me', h('p', null, 'Show more')); void answer(text, 8); }]);
    quick.push(again(), browse);
    kids.push(replies(quick));
    say('helpy', ...kids);
    busy = false;
  }

  // File previews: a thumbnail for photos and videos, a short snippet for text, a type badge for the rest.
  const urls = new Map<File, string>();
  const urlOf = (f: File) => { let u = urls.get(f); if (!u) { u = URL.createObjectURL(f); urls.set(f, u); } return u; };
  const drop = (f: File) => { const u = urls.get(f); if (u) { URL.revokeObjectURL(u); urls.delete(f); } };
  const extOf = (f: File) => (f.name.includes('.') ? f.name.split('.').pop() || '' : f.type.split('/')[1] || 'file').slice(0, 5).toUpperCase();
  function kindOf(f: File): string {
    const t = f.type, e = extOf(f).toLowerCase();
    if (t.startsWith('image/') || ['heic', 'heif', 'webp', 'avif'].includes(e)) return 'Photo';
    if (t.startsWith('video/')) return 'Video';
    if (t.startsWith('audio/')) return 'Audio';
    if (t === 'application/pdf' || e === 'pdf') return 'PDF';
    if (t.startsWith('text/') || ['json', 'csv', 'md', 'txt', 'xml', 'yaml', 'yml', 'html', 'js', 'ts', 'css'].includes(e)) return 'Text';
    if (['zip', 'rar', '7z', 'gz', 'tar'].includes(e)) return 'Archive';
    if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt'].includes(e)) return 'Document';
    return 'File';
  }
  function thumb(f: File, size: 'big' | 'small' = 'big'): HTMLElement {
    const kind = kindOf(f);
    const box = h('span', { class: `hchat__thumb hchat__thumb--${size} hchat__thumb--${kind.toLowerCase()}` });
    const badge = () => box.replaceChildren(h('span', { class: 'hchat__thumbext' }, extOf(f) || kind));
    if (kind === 'Photo') {
      const img = h('img', { src: urlOf(f), alt: '', decoding: 'async' }) as HTMLImageElement;
      img.addEventListener('error', badge, { once: true });
      box.append(img);
    } else if (kind === 'Video') {
      const v = h('video', { src: `${urlOf(f)}#t=0.1`, muted: '', preload: 'metadata', playsinline: '' }) as HTMLVideoElement;
      v.muted = true;
      v.addEventListener('error', badge, { once: true });
      box.append(v, h('span', { class: 'hchat__play', 'aria-hidden': 'true' }, '▶'));
    } else if (kind === 'Audio') {
      box.append(h('span', { class: 'hchat__wave', 'aria-hidden': 'true' }, ...Array.from({ length: 5 }, () => h('i'))), h('span', { class: 'hchat__thumbext' }, extOf(f)));
    } else if (kind === 'Text' && size === 'big' && f.size < 2_000_000) {
      const pre = h('span', { class: 'hchat__snip' });
      box.append(pre, h('span', { class: 'hchat__thumbext' }, extOf(f)));
      f.slice(0, 400).text().then((t) => { pre.textContent = t.slice(0, 160); }).catch(badge);
    } else badge();
    return box;
  }

  function renderFiles() {
    chips.hidden = !files.length;
    chips.replaceChildren(...files.map((f, i) => {
      const x = h('button', { type: 'button', class: 'hchat__x', 'aria-label': `Remove ${f.name}` }, '×');
      x.addEventListener('click', () => { files.splice(i, 1); drop(f); renderFiles(); void liveMatch(); });
      const card = h('span', { class: 'hchat__file', style: `--i:${i}` }, thumb(f),
        h('span', { class: 'hchat__fmeta' },
          h('span', { class: 'hchat__fname', title: f.name }, f.name),
          h('span', { class: 'hchat__fsize' }, `${kindOf(f)} · ${formatBytes(f.size)}`),
          h('span', { class: 'hchat__fbar', 'aria-hidden': 'true' }, h('i'))),
        x);
      return card;
    }));
    sync();
  }

  function addFiles(list: FileList | File[]) {
    const fresh = Array.from(list).slice(0, 20);
    if (!fresh.length) return;
    files = [...files, ...fresh].slice(0, 20);
    renderFiles();
    const kinds = [...new Set(fresh.map(kindOf))];
    const label = fresh.length === 1 ? fresh[0].name : `${fresh.length} files (${kinds.join(', ').toLowerCase()})`;
    say('me', h('div', { class: 'hchat__stack' }, ...fresh.slice(0, 4).map((f, i) => { const t = thumb(f, 'small'); t.style.setProperty('--i', String(i)); return t; }), fresh.length > 4 ? h('span', { class: 'hchat__more' }, `+${fresh.length - 4}`) : ''), h('p', null, `Added ${label}`));
    void answer(q.value.trim());
  }

  // Live matches as you type, before you send.
  let liveTimer = 0;
  async function liveMatch() {
    const text = q.value.trim();
    if (text.length < 2) { live.hidden = true; live.replaceChildren(); return; }
    let all: ClientTool[];
    try { all = await index(); } catch { return; }
    if (q.value.trim() !== text) return;
    const found = suggest(text, all, { files, priority: PRIORITY, limit: 4 });
    live.hidden = !found.length;
    live.replaceChildren(h('span', { class: 'hchat__livelabel' }, 'Best matches'), ...found.map((t) => opener(h('a', { class: 'hchat__pill', href: `/${t.s}`, style: tint(t.c) }, h('span', { class: 'hchat__dot', 'aria-hidden': 'true' }), t.n) as HTMLAnchorElement, `/${t.s}`)));
  }

  function submit(text: string) {
    if (busy || (!text && !files.length)) return;
    if (text) say('me', h('p', null, text));
    q.value = ''; grow(); sync();
    live.hidden = true;
    void answer(text);
  }

  q.addEventListener('input', () => { grow(); sync(); clearTimeout(liveTimer); liveTimer = window.setTimeout(() => void liveMatch(), 120); });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(q.value.trim()); }
    if (e.key === 'Escape' && q.value) { e.preventDefault(); q.value = ''; grow(); sync(); void liveMatch(); }
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); submit(q.value.trim()); });
  pick.addEventListener('change', () => { if (pick.files) addFiles(pick.files); pick.value = ''; });
  root.querySelectorAll<HTMLButtonElement>('[data-chat-prompt]').forEach((b) => b.addEventListener('click', () => submit(b.dataset.chatPrompt || '')));
  root.querySelector('[data-chat-reset]')?.addEventListener('click', () => {
    log.replaceChildren(); files.forEach(drop); files = []; renderFiles(); thread.hidden = true; root.classList.remove('is-chatting'); q.focus();
  });
  root.querySelector('[data-chat-paste]')?.addEventListener('click', async () => {
    try {
      const items = await navigator.clipboard.read();
      const got: File[] = [];
      for (const it of items) {
        const img = it.types.find((t) => t.startsWith('image/'));
        if (img) got.push(new File([await it.getType(img)], `pasted-${got.length + 1}.${img.split('/')[1]}`, { type: img }));
      }
      if (got.length) return addFiles(got);
      const text = await navigator.clipboard.readText();
      if (text.trim()) { q.value = text; grow(); sync(); q.focus(); void liveMatch(); }
    } catch { q.focus(); q.placeholder = 'Press ⌘V (Ctrl+V) to paste here'; }
  });
  q.addEventListener('paste', (e) => {
    const list = Array.from(e.clipboardData?.files || []);
    if (list.length) { e.preventDefault(); addFiles(list); }
  });

  // Drop files anywhere on the hero.
  let depth = 0;
  root.addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { depth++; root.classList.add('is-over'); } });
  root.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) root.classList.remove('is-over'); });
  root.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  root.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); depth = 0; root.classList.remove('is-over'); if (e.dataTransfer?.files) addFiles(e.dataTransfer.files); });

  sync();
}

const MODE_KEY = 'helpytools:home-mode';

/** Home view: the classic tools hero (default) or the chat. The choice is remembered on this device. */
const HI = ['Hi, I am Helpy!', 'Tell me the job, or drop a file.', 'I will find the right tool.'];
let hiTimer = 0;
/** Helpy pops up with a little sparkle burst and types a short hello. */
function greet(): void {
  const root = document.querySelector<HTMLElement>('[data-chat]');
  const hi = root?.querySelector<HTMLElement>('[data-chat-hi]');
  if (!root || !hi) return;
  root.classList.remove('is-entering'); void root.offsetWidth; root.classList.add('is-entering');
  window.clearTimeout(hiTimer);
  if (reduced()) { hi.textContent = HI[1]; return; }
  let line = 0, ch = 0;
  const tick = () => {
    ch++;
    hi.textContent = HI[line].slice(0, ch);
    if (ch < HI[line].length) { hiTimer = window.setTimeout(tick, 34); return; }
    if (line < HI.length - 1) { hiTimer = window.setTimeout(() => { line++; ch = 0; tick(); }, 1400); }
  };
  hi.textContent = '';
  hiTimer = window.setTimeout(tick, 420);
}

export function setHomeMode(mode: 'classic' | 'chat'): void {
  const apply = () => {
    if (mode === 'chat') document.documentElement.dataset.home = 'chat';
    else delete document.documentElement.dataset.home;
  };
  const same = (document.documentElement.dataset.home === 'chat') === (mode === 'chat');
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (!same && doc.startViewTransition && !reduced()) {
    document.documentElement.dataset.vt = mode;
    const vt = doc.startViewTransition(apply) as { finished?: Promise<void> };
    void vt.finished?.finally(() => { delete document.documentElement.dataset.vt; });
  } else apply();
  if (!same && mode === 'chat') greet();
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* private mode */ }
  document.querySelectorAll<HTMLButtonElement>('[data-home-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.homeMode === mode)));
}

export function initHomeMode(): void {
  const now = document.documentElement.dataset.home === 'chat' ? 'chat' : 'classic';
  if (now === 'chat') greet();
  document.querySelectorAll<HTMLButtonElement>('[data-home-mode]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.homeMode === now));
    b.addEventListener('click', () => {
      const m = b.dataset.homeMode === 'chat' ? 'chat' : 'classic';
      setHomeMode(m);
      if (m === 'chat') document.querySelector<HTMLTextAreaElement>('[data-chat-q]')?.focus({ preventScroll: true });
    });
  });
}

/** Lets other parts of the page (the rail, the top bar) send people to the home chat. */
export function focusHomeChat(pickFile = false): boolean {
  const root = document.querySelector<HTMLElement>('[data-chat]');
  if (!root) return false;
  setHomeMode('chat');
  root.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  if (pickFile) root.querySelector<HTMLInputElement>('[data-chat-input]')?.click();
  else root.querySelector<HTMLTextAreaElement>('[data-chat-q]')?.focus({ preventScroll: true });
  return true;
}
