/**
 * Tool page runtime: loads the tool's UI module, wires the result bar (downloads, Send to, tray, chains),
 * the statement and the pin button. Each tool's code is its own chunk, loaded only on its page.
 */
import type { MountFn, StatementData, ToolMeta, ToolResult } from './types';
import { h, announce } from './dom';
import { formatBytes } from './format';
import { downloadFile, downloadZip, copyImage } from './download';
import { renderStatement, statementToPng, postText } from './statement';
import { takeHandoff, trayAdd, setHandoff } from './tray';
import { readChain, stepUrl } from './chain';
import { nextTools } from './index-client';
import { pin, unpin, isPinned, onRowChange, getRow, keyLabel, ROW_MAX } from './row';
import { isFav, toggleFav, onFavsChange } from './favs';
import { recordJob, BADGES, type Badge } from './progress';

const loaders = import.meta.glob<{ mount: MountFn }>('../tools/*/ui.ts');

async function main() {
  const shell = document.querySelector<HTMLElement>('[data-tool-shell]');
  if (!shell) return;
  const meta = JSON.parse(document.getElementById('tool-meta')!.textContent || '{}') as ToolMeta;
  const root = shell.querySelector<HTMLElement>('[data-tool-root]')!;
  const errorEl = shell.querySelector<HTMLElement>('[data-tool-error]')!;
  const resultEl = shell.querySelector<HTMLElement>('[data-tool-result]')!;
  const statementEl = shell.querySelector<HTMLElement>('[data-tool-statement]')!;
  setupPin(meta);
  setupFav(meta);

  const chain = readChain(location.search);
  if (chain) showChainBanner(chain.steps, chain.index);

  const ctx = {
    meta,
    initialFiles: await takeHandoff().catch(() => [] as File[]),
    emitResult: (r: ToolResult) => showResult(r, meta, resultEl, chain),
    statement: (s: StatementData) => showStatement(s, meta, statementEl),
    error: (msg: string | null) => {
      errorEl.hidden = !msg; errorEl.textContent = msg || '';
      if (msg) { announce(msg); errorEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    },
    reset: () => { resultEl.hidden = true; resultEl.replaceChildren(); statementEl.hidden = true; statementEl.replaceChildren(); errorEl.hidden = true; },
    preset: meta.preset || {},
  };

  // A preset page (meta.base) runs its base tool's UI with the preset's starting settings.
  const loader = loaders[`../tools/${meta.base || meta.slug}/ui.ts`];
  if (!loader) { ctx.error('This tool failed to load. Please reload the page.'); return; }
  try {
    const mod = await loader();
    root.replaceChildren();
    mod.mount(root, ctx);
    root.removeAttribute('aria-busy');
  } catch (e) {
    console.error(e);
    ctx.error('This tool failed to load. Please reload the page.');
  }
}

/** The finish moment: count the job (this browser only) and show a short cheer. Nothing when the game layer is off. */
function cheer(meta: ToolMeta) {
  const { progress, levelUp, newBadges } = recordJob(meta.category);
  if (!progress.jobs) return;
  const title = levelUp ? `Level up! You reached level ${progress.level}` : newBadges.length ? `Badge: ${BADGES[newBadges[0] as Badge]}` : 'Job done!';
  const sub = `${progress.jobs} ${progress.jobs === 1 ? 'job' : 'jobs'} done · level ${progress.level}${progress.streak > 1 ? ` · ${progress.streak} day streak` : ''}`;
  document.querySelector('.cheer')?.remove();
  const box = h('div', { class: `cheer${levelUp || newBadges.length ? ' cheer--big' : ''}`, 'aria-hidden': 'true' },
    h('img', { src: '/favicon.svg', alt: '', width: '36', height: '36' }),
    h('span', { class: 'cheer__text' }, h('strong', {}, title), h('span', {}, sub)));
  document.body.append(box);
  announce(`${title}. ${sub}.`);
  window.setTimeout(() => box.classList.add('is-out'), 3200);
  window.setTimeout(() => box.remove(), 3700);
}

function showResult(r: ToolResult, meta: ToolMeta, el: HTMLElement, chain: ReturnType<typeof readChain>) {
  el.hidden = false;
  cheer(meta);
  const files = r.files;
  const total = files.reduce((n, f) => n + f.size, 0);
  const list = h('ul', { class: 'files files--result' }, files.slice(0, 50).map((f) => h('li', { class: 'files__item' },
    h('span', { class: 'files__name', title: f.name }, f.name),
    h('span', { class: 'files__size' }, formatBytes(f.size)),
    h('button', { type: 'button', class: 'btn btn--ghost btn--sm', onclick: () => downloadFile(f), 'aria-label': `Download ${f.name}` }, 'Download'),
  )));
  const more = files.length > 50 ? h('p', { class: 'muted' }, `and ${files.length - 50} more in the zip`) : null;
  const actions = h('div', { class: 'row' });
  if (files.length > 1) actions.append(h('button', { type: 'button', class: 'btn', onclick: () => downloadZip(files, `${meta.slug}-helpytools`) }, `Download all (${files.length}) as zip`));
  else if (files.length === 1) actions.append(h('button', { type: 'button', class: 'btn', 'data-primary-download': '', onclick: () => downloadFile(files[0]) }, 'Download'));
  const trayBtn = h('button', { type: 'button', class: 'btn btn--ghost' }, 'Add to tray');
  trayBtn.addEventListener('click', async () => {
    try { await trayAdd(files, meta.slug); trayBtn.textContent = 'In the tray'; trayBtn.disabled = true; }
    catch (e) { trayBtn.textContent = e instanceof Error ? e.message : 'Could not add'; }
  });
  if (files.length) actions.append(trayBtn);

  const sendWrap = h('div', { class: 'send' });
  const nodes: (Node | null)[] = [
    h('div', { class: 'result__head' }, h('h2', { class: 'result__title' }, 'Result'), h('span', { class: 'muted mono' }, files.length ? `${files.length} ${files.length === 1 ? 'file' : 'files'} · ${formatBytes(total)}` : '')),
    r.summary ? h('p', { class: 'result__summary' }, r.summary) : null,
    files.length ? list : null, more, actions, sendWrap,
  ];
  el.replaceChildren(...nodes.filter((n): n is Node => !!n));
  announce(r.summary || `Done. ${files.length} ${files.length === 1 ? 'file' : 'files'} ready.`);
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

  if (!files.length) return;
  // Chain: next step button.
  if (chain && chain.index < chain.steps.length - 1) {
    const next = chain.steps[chain.index + 1];
    sendWrap.append(h('button', { type: 'button', class: 'btn btn--amber', onclick: async () => {
      const items = await trayAdd(files, meta.slug); setHandoff(items.map((i) => i.id)); location.href = stepUrl(chain.steps, chain.index + 1);
    } }, `Next step: ${next.replace(/-/g, ' ')}`));
  }
  // Send to: tools that accept these outputs.
  const outputs = Array.from(new Set(files.map((f) => f.type).filter(Boolean)));
  nextTools(outputs.length ? outputs : meta.outputs, meta.slug).then((tools) => {
    if (!tools.length) return;
    const fitting = tools.filter((t) => files.every((f) => (t.a || []).some((a) => a === f.type || (a.endsWith('/*') && f.type.startsWith(a.slice(0, -1))) || (a.startsWith('.') && f.name.toLowerCase().endsWith(a)))));
    if (!fitting.length) return;
    sendWrap.append(h('details', { class: 'send__menu' },
      h('summary', { class: 'btn btn--ghost' }, 'Send to another tool'),
      h('div', { class: 'send__list' }, fitting.slice(0, 18).map((t) => h('button', { type: 'button', class: 'chip', onclick: async () => {
        const items = await trayAdd(files, meta.slug); setHandoff(items.map((i) => i.id)); location.href = `/${t.s}`;
      } }, t.n)))));
  }).catch(() => undefined);
}

async function showStatement(s: StatementData, meta: ToolMeta, el: HTMLElement) {
  el.hidden = false;
  const fig = renderStatement(s, meta);
  const status = h('span', { class: 'muted', role: 'status', style: 'font-size:13px' });
  const save = h('button', { type: 'button', class: 'btn btn--ghost btn--sm', onclick: async () => {
    const png = await statementToPng(s, meta); downloadFile(new File([png], `${meta.slug}-statement.png`, { type: 'image/png' }));
  } }, 'Save image');
  const copy = h('button', { type: 'button', class: 'btn btn--ghost btn--sm', onclick: async () => {
    const ok = await copyImage(await statementToPng(s, meta)); status.textContent = ok ? 'Image copied' : 'Copying images is not supported here. Use Save image.';
  } }, 'Copy image');
  const post = h('a', { class: 'btn btn--ghost btn--sm', target: '_blank', rel: 'noopener', href: `https://x.com/intent/post?text=${encodeURIComponent(postText(s, meta))}` }, 'Post on X');
  el.replaceChildren(h('div', { class: 'statement-wrap' }, fig, h('div', { class: 'stack', style: 'gap:8px' },
    h('p', { class: 'label' }, 'Your statement'),
    h('p', { class: 'muted', style: 'font-size:14px;max-width:34ch' }, 'A receipt of what just happened on your device. Save it, or post it with your own words.'),
    h('div', { class: 'row' }, save, copy, post), status)));
}

function setupPin(meta: ToolMeta) {
  const btn = document.querySelector<HTMLButtonElement>('[data-pin]');
  if (!btn) return;
  const paint = () => {
    const pinned = isPinned(meta.slug);
    const slot = getRow().indexOf(meta.slug);
    btn.setAttribute('aria-pressed', String(pinned));
    btn.querySelector('[data-pin-label]')!.textContent = pinned ? `In your kit, key ${keyLabel(slot)}` : 'Pin to your kit';
  };
  btn.addEventListener('click', () => {
    if (isPinned(meta.slug)) unpin(meta.slug);
    else if (!pin(meta.slug)) { btn.querySelector('[data-pin-label]')!.textContent = `Your kit is full (${ROW_MAX}). Unpin one first.`; return; }
    paint();
  });
  onRowChange(paint);
  paint();
}

function setupFav(meta: ToolMeta) {
  const btn = document.querySelector<HTMLButtonElement>('[data-fav]');
  if (!btn) return;
  const paint = () => {
    const on = isFav(meta.slug);
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('[data-fav-label]')!.textContent = on ? 'In your favourites' : 'Add to favourites';
  };
  btn.addEventListener('click', () => {
    const on = toggleFav(meta.slug);
    paint();
    if (on) { btn.classList.remove('is-pop'); void btn.offsetWidth; btn.classList.add('is-pop'); }
    announce(on ? `${meta.name} added to favourites` : `${meta.name} removed from favourites`);
  });
  onFavsChange(paint);
  paint();
}

function showChainBanner(steps: string[], index: number) {
  const el = document.querySelector<HTMLElement>('[data-chain]');
  if (!el) return;
  el.hidden = false;
  el.replaceChildren(h('span', { class: 'label' }, `Chain · step ${index + 1} of ${steps.length}`),
    h('ol', { class: 'chain__steps' }, steps.map((s, i) => h('li', { 'aria-current': i === index ? 'step' : null, class: i < index ? 'is-done' : '' },
      i === index ? s.replace(/-/g, ' ') : h('a', { href: stepUrl(steps, i) }, s.replace(/-/g, ' '))))));
}

main();
