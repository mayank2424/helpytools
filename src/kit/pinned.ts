/** The /pinned page: your kit, favourites and recent tools, drawn from this browser's storage. */
import { loadIndex } from './index-client';
import { getRow, unpin, onRowChange, keyLabel } from './row';
import { getFavs, toggleFav, onFavsChange } from './favs';
import { readRecent } from './nav';
import { toolArt } from '../data/art';
import { announce } from './dom';
import type { ClientTool } from '../tools/registry';

type Kind = 'kit' | 'favs' | 'recent';

function card(t: ClientTool, kind: Kind, slot: number): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'pcard';
  li.style.setProperty('--c', `var(--cat-${t.c})`);
  li.style.setProperty('--c-soft', `var(--cat-${t.c}-soft)`);
  const a = document.createElement('a');
  a.className = 'pcard__link';
  a.href = `/${t.s}`;
  const art = document.createElement('span');
  art.className = 'pcard__art';
  art.innerHTML = toolArt({ slug: t.s, category: t.c, accepts: t.a }); // our own SVG, built from slugs we validated
  const name = document.createElement('span'); name.className = 'pcard__name'; name.textContent = t.n;
  const desc = document.createElement('span'); desc.className = 'pcard__desc'; desc.textContent = t.d;
  a.append(art, name, desc);
  li.append(a);
  if (kind === 'kit') {
    const k = document.createElement('kbd'); k.className = 'pcard__key'; k.textContent = keyLabel(slot); k.title = `Press ${keyLabel(slot)} on any page`;
    li.append(k);
  }
  if (kind !== 'recent') {
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'pcard__x';
    x.setAttribute('aria-label', kind === 'kit' ? `Unpin ${t.n}` : `Remove ${t.n} from favourites`);
    x.textContent = '×';
    x.addEventListener('click', () => {
      if (kind === 'kit') unpin(t.s); else toggleFav(t.s);
      announce(kind === 'kit' ? `${t.n} unpinned` : `${t.n} removed from favourites`);
    });
    li.append(x);
  }
  return li;
}

export async function initPinned(): Promise<void> {
  let byslug = new Map<string, ClientTool>();
  try { byslug = new Map((await loadIndex()).map((t) => [t.s, t])); } catch { /* offline and not cached: lists stay empty */ }
  const fill = (kind: Kind, slugs: string[]) => {
    const list = document.querySelector<HTMLElement>(`[data-list-${kind}]`);
    if (!list) return;
    const tools = slugs.map((s) => byslug.get(s)).filter((t): t is ClientTool => !!t);
    list.replaceChildren(...tools.map((t, i) => card(t, kind, i)));
    const n = document.querySelector<HTMLElement>(`[data-n-${kind}]`);
    if (n) n.textContent = String(tools.length);
    const empty = document.querySelector<HTMLElement>(`[data-empty-${kind}]`);
    if (empty) empty.hidden = tools.length > 0;
    list.hidden = tools.length === 0;
    if (kind === 'recent') { const g = document.querySelector<HTMLElement>('[data-group-recent]'); if (g) g.hidden = tools.length === 0; }
  };
  const draw = () => { fill('kit', getRow()); fill('favs', getFavs()); fill('recent', readRecent().slice(0, 8)); };
  draw();
  onRowChange(draw);
  onFavsChange(draw);
}
