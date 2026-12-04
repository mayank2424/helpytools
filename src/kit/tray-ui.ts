/** The tray drawer: pick files, open them in a tool, download or remove them. */
import { trayList, trayRemove, trayClear, setHandoff, type TrayItem } from './tray';
import { toolsForAll } from './index-client';
import { formatBytes } from './format';
import { downloadFile, downloadZip } from './download';
import { h } from './dom';

const selected = new Set<string>();

export async function openTray(): Promise<void> {
  const dlg = document.getElementById('tray') as HTMLDialogElement | null;
  if (!dlg) return;
  await render(dlg);
  if (!dlg.open) dlg.showModal();
  dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
}

async function render(dlg: HTMLDialogElement) {
  const body = dlg.querySelector('[data-tray-body]') as HTMLElement;
  const items = await trayList();
  for (const id of [...selected]) if (!items.some((i) => i.id === id)) selected.delete(id);
  if (!selected.size) items.forEach((i) => selected.add(i.id));
  const total = items.reduce((n, i) => n + i.file.size, 0);

  if (!items.length) {
    body.replaceChildren(h('p', { class: 'muted' }, 'The tray is empty. Drop files on any page, or send results here from a tool.'));
    return;
  }
  const chosen = items.filter((i) => selected.has(i.id));
  const list = h('ul', { class: 'tray__list' }, items.map((it) => h('li', { class: 'tray__item' },
    h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: selected.has(it.id), onchange: (e: Event) => { (e.target as HTMLInputElement).checked ? selected.add(it.id) : selected.delete(it.id); render(dlg); } }),
      h('span', { class: 'tray__name' }, it.file.name)),
    h('span', { class: 'tray__size' }, formatBytes(it.file.size)),
    h('button', { type: 'button', class: 'files__remove', 'aria-label': `Remove ${it.file.name}`, onclick: async () => { await trayRemove(it.id); selected.delete(it.id); render(dlg); } }, '×'),
  )));
  const openWith = h('div', { class: 'stack' }, h('p', { class: 'label' }, chosen.length ? `Open ${chosen.length === 1 ? 'it' : `these ${chosen.length}`} with` : 'Select files to see tools'));
  body.replaceChildren(
    h('p', { class: 'muted', style: 'font-size:14px' }, `${items.length} ${items.length === 1 ? 'file' : 'files'}, ${formatBytes(total)}. Stored in this browser only.`),
    list,
    openWith,
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn btn--ghost btn--sm', disabled: !chosen.length, onclick: () => downloadSelected(chosen) }, chosen.length > 1 ? 'Download as zip' : 'Download'),
      h('button', { type: 'button', class: 'btn btn--ghost btn--sm', onclick: async () => { await trayClear(); selected.clear(); render(dlg); } }, 'Clear the tray')),
  );
  if (chosen.length) {
    const tools = await toolsForAll(chosen.map((c) => c.file));
    const here = document.body.dataset.tool;
    openWith.appendChild(tools.length
      ? h('div', { class: 'tray__tools' }, tools.slice(0, 24).map((t) => h('a', { href: `/${t.s}`, class: `chip${t.s === here ? ' is-current' : ''}`, onclick: () => setHandoff(chosen.map((c) => c.id)) }, t.n)))
      : h('p', { class: 'muted' }, 'No single tool takes all of these. Select fewer files.'));
  }
}

function downloadSelected(items: TrayItem[]) {
  if (items.length === 1) downloadFile(items[0].file);
  else downloadZip(items.map((i) => i.file), 'helpytools-tray');
}
