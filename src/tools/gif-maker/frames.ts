/**
 * An ordered list of images for the image makers (GIF maker, sprite sheet): drop, decode, thumbnails, drag or
 * arrow keys to reorder, remove. Decoding failures are reported through ctx.error and the file is left out.
 */
import type { ToolContext } from '../../kit/types';
import { h, dropZone, announce } from '../../kit/dom';
import { loadBitmap, previewUrl } from '../convert-image/client';
import { sortable, moveItem } from '../merge-pdf/shared/sortable';

export const IMAGE_ACCEPT = ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg', '.jxl'];

export interface Entry { key: string; file: File; bmp: ImageBitmap; w: number; h: number; url: string }

export const STRIP_CSS = `
.mr-strip { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 10px; list-style: none; margin: 0; padding: 0; }
.mr-card { display: flex; flex-direction: column; gap: 6px; padding: 8px; background: var(--card); border: 1.5px solid var(--rule); border-radius: 8px; min-width: 0; touch-action: auto; }
.mr-card.is-dragging { opacity: 0.6; border-color: var(--ink); }
.mr-pick { all: unset; display: flex; flex-direction: column; gap: 6px; cursor: grab; border-radius: 4px; min-width: 0; touch-action: none; }
.mr-pick:focus-visible { outline: 2px solid var(--focus, var(--amber)); outline-offset: 2px; }
.mr-thumb { display: grid; place-items: center; aspect-ratio: 1; border-radius: 4px; overflow: hidden; background: repeating-conic-gradient(var(--paper-2) 0% 25%, var(--card) 0% 50%) 50% / 14px 14px; }
.mr-thumb img { width: 100%; height: 100%; object-fit: contain; }
.mr-name { display: flex; gap: 6px; font: 400 12px/1.3 var(--mono); min-width: 0; }
.mr-name b { font-weight: 600; flex: none; }
.mr-name span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mr-tools { display: flex; gap: 4px; }
.mr-tools button { flex: 1; min-width: 0; min-height: 44px; border: 1px solid var(--rule-strong); border-radius: 6px; background: var(--card); color: var(--ink); font: 500 15px/1 var(--sans); cursor: pointer; }
.mr-tools button:hover { border-color: var(--ink); }
.mr-tools button:disabled { opacity: 0.4; cursor: default; }
`;

let seq = 0;

export function imageStrip(ctx: ToolContext, o: { label: string; hint: string; max: number; noun?: string; onChange(entries: Entry[]): void; onBusy?(busy: boolean): void }) {
  let entries: Entry[] = [];
  const grid = h('ul', { class: 'mr-strip', 'aria-label': `Images in order` });
  const help = h('p', { class: 'muted', style: 'font-size:14px', hidden: true }, 'Drag images into order, or focus one and use the arrow keys.');
  const cards = new Map<string, HTMLElement>();
  const drop = dropZone({
    accept: IMAGE_ACCEPT, multiple: true, label: o.label, hint: o.hint,
    onFiles: (f) => { ctx.error(null); void add(f); },
    onReject: (bad) => ctx.error(`${bad[0].name} is not an image. This tool opens JPG, PNG, WebP, GIF, AVIF, HEIC, TIFF, BMP and SVG files.`),
  });

  async function add(files: File[]) {
    const room = o.max - entries.length;
    if (room <= 0) { ctx.error(`You can use up to ${o.max} images.`); return; }
    const take = files.slice(0, room);
    const errors: string[] = [];
    o.onBusy?.(true);
    try {
      for (const file of take) {
        try {
          const l = await loadBitmap(file);
          const url = await previewUrl(file, 240).catch(() => '');
          entries.push({ key: `e${++seq}`, file, bmp: l.bitmap, w: l.width, h: l.height, url });
        } catch (e) {
          errors.push(e instanceof Error && e.message ? e.message : `${file.name} could not be read as an image.`);
        }
      }
    } finally { o.onBusy?.(false); }
    if (files.length > take.length) errors.push(`Only the first ${o.max} images are used.`);
    if (errors.length) ctx.error(errors.join(' '));
    paint();
    o.onChange(entries);
    if (take.length - errors.length > 0) announce(`${entries.length} ${entries.length === 1 ? 'image' : 'images'} ready.`);
  }

  const move = (key: string, by: number) => {
    const i = entries.findIndex((x) => x.key === key);
    if (i + by < 0 || i + by >= entries.length) return;
    entries = moveItem(entries, i, i + by); paint(); o.onChange(entries);
    announce(`${entries[i + by].file.name} moved to position ${i + by + 1}.`);
  };
  const remove = (key: string) => {
    const e = entries.find((x) => x.key === key);
    if (!e) return;
    release(e);
    entries = entries.filter((x) => x.key !== key); paint(); o.onChange(entries);
    announce(`Removed ${e.file.name}.`);
  };
  const release = (e: Entry) => { if (e.url) URL.revokeObjectURL(e.url); e.bmp.close(); cards.get(e.key)?.remove(); cards.delete(e.key); };

  function card(e: Entry) {
    let c = cards.get(e.key);
    if (c) return c;
    c = h('li', { class: 'mr-card', dataset: { key: e.key } },
      h('button', { type: 'button', class: 'mr-pick', 'data-drag-handle': '', 'aria-label': `${e.file.name}, ${e.w}x${e.h}. Use the arrow keys to move it.` },
        h('span', { class: 'mr-thumb' }, e.url ? h('img', { src: e.url, alt: '', decoding: 'async' }) : h('span', { class: 'muted' }, 'No preview')),
        h('span', { class: 'mr-name' }, h('b', { 'data-pos': '' }), h('span', { title: e.file.name }, e.file.name))),
      h('span', { class: 'mr-tools' },
        h('button', { type: 'button', 'aria-label': `Move ${e.file.name} earlier`, 'data-prev': '', onclick: () => move(e.key, -1) }, '←'),
        h('button', { type: 'button', 'aria-label': `Move ${e.file.name} later`, 'data-next': '', onclick: () => move(e.key, 1) }, '→'),
        h('button', { type: 'button', 'aria-label': `Remove ${e.file.name}`, onclick: () => remove(e.key) }, '×')));
    cards.set(e.key, c);
    return c;
  }
  function paint() {
    entries.forEach((e, i) => {
      const el = card(e);
      el.querySelector('[data-pos]')!.textContent = `${i + 1}`;
      (el.querySelector('[data-prev]') as HTMLButtonElement).disabled = i === 0;
      (el.querySelector('[data-next]') as HTMLButtonElement).disabled = i === entries.length - 1;
      if (grid.children[i] !== el) grid.insertBefore(el, grid.children[i] || null);
    });
    grid.hidden = !entries.length;
    help.hidden = entries.length < 2;
  }
  const unsort = sortable({
    container: grid,
    describe: (k) => entries.find((e) => e.key === k)?.file.name || 'Image',
    onReorder: (keys) => { const by = new Map(entries.map((e) => [e.key, e])); entries = keys.map((k) => by.get(k)!); paint(); o.onChange(entries); },
  });
  grid.hidden = true;
  return {
    el: h('div', { class: 'stack' }, drop, help, grid),
    add,
    get entries() { return entries; },
    clear() { entries.forEach(release); entries = []; paint(); o.onChange(entries); },
    destroy() { unsort(); entries.forEach(release); },
  };
}
