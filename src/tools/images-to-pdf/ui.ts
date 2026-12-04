import type { ToolContext } from '../../kit/types';
import { h, field, select, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, extOf, baseName } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { sortable, moveItem } from '../merge-pdf/shared/sortable';
import { jpegOrientation, type PageSize, type Orientation } from './logic';

interface Entry { key: string; file: File; url: string }
let seq = 0;

/** Re-encode through a canvas: upright orientation, and formats PDF cannot hold. */
async function viaCanvas(file: File): Promise<{ bytes: ArrayBuffer; kind: 'jpg' | 'png' }> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions); }
  catch { throw new Error(`${file.name} could not be opened as an image. It may be damaged, or this browser cannot read that format.`); }
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0);
  bmp.close();
  let alpha = false;
  if (!/jpe?g/i.test(file.type) && c.width * c.height <= 25_000_000) {
    const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { alpha = true; break; }
  }
  const png = alpha || /png|gif|bmp/i.test(file.type);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, png ? 'image/png' : 'image/jpeg', 0.92));
  c.width = c.height = 0;
  if (!blob) throw new Error(`${file.name} is too large to convert in this browser.`);
  return { bytes: await blob.arrayBuffer(), kind: png ? 'png' : 'jpg' };
}

async function prepare(file: File): Promise<{ name: string; bytes: ArrayBuffer; kind: 'jpg' | 'png' }> {
  const ext = extOf(file.name);
  const bytes = await file.arrayBuffer();
  if (ext === 'jpg' || ext === 'jpeg' || file.type === 'image/jpeg') {
    if (jpegOrientation(new Uint8Array(bytes)) === 1) return { name: file.name, bytes, kind: 'jpg' };
  } else if (ext === 'png' || file.type === 'image/png') {
    return { name: file.name, bytes, kind: 'png' };
  }
  return { name: file.name, ...(await viaCanvas(file)) };
}

export function mount(root: HTMLElement, ctx: ToolContext) {
  let entries: Entry[] = [];
  const grid = h('ol', { class: 'pdfx-grid pdfx-grid--small', 'aria-label': 'Images in page order', style: 'list-style:none;margin:0;padding:0' });
  const sizeSel = select([{ value: 'a4', label: 'A4' }, { value: 'letter', label: 'US Letter' }, { value: 'fit', label: 'Same as each image' }], 'a4');
  const orientSel = select([{ value: 'auto', label: 'Match each image' }, { value: 'portrait', label: 'Portrait' }, { value: 'landscape', label: 'Landscape' }], 'auto');
  const marginSel = select([{ value: '0', label: 'None' }, { value: '10', label: 'Small (10 mm)' }, { value: '20', label: 'Large (20 mm)' }], '10');
  const orientField = field('Orientation', orientSel);
  sizeSel.addEventListener('change', () => { orientField.hidden = sizeSel.value === 'fit'; });

  const shell = pdfShell({
    root, ctx, multiple: true, hideList: true,
    dropLabel: 'Drop images', dropHint: 'JPG, PNG, WebP, GIF or BMP. HEIC is not supported here. Nothing is uploaded.',
    actionLabel: 'Make PDF',
    rejectMessage: (n) => /\.hei[cf]$/i.test(n) ? `${n} is a HEIC photo, which this tool cannot read. Convert it to JPG first, then drop the JPG here.` : `${n} is not a supported image. Use JPG, PNG, WebP, GIF or BMP.`,
    onFiles(files, added) {
      const keep = entries.filter((e) => files.includes(e.file));
      for (const e of entries) if (!files.includes(e.file)) URL.revokeObjectURL(e.url);
      for (const f of added) keep.push({ key: `i${++seq}`, file: f, url: URL.createObjectURL(f) });
      entries = keep;
      paint();
    },
    async run(_files, job) {
      const images: { name: string; bytes: ArrayBuffer; kind: 'jpg' | 'png' }[] = [];
      for (let i = 0; i < entries.length; i++) {
        job.progress(i / entries.length * 0.4, `Reading ${entries[i].file.name}`);
        images.push(await prepare(entries[i].file));
      }
      const out = await runJob<ArrayBuffer>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { images, size: sizeSel.value as PageSize, orient: orientSel.value as Orientation, margin: Number(marginSel.value) },
        { signal: job.signal, onProgress: (p, l) => job.progress(0.4 + p * 0.6, l), transfer: images.map((x) => x.bytes) });
      const name = entries.length === 1 ? `${baseName(entries[0].file.name)}.pdf` : 'images.pdf';
      const file = makeFile(out, name, 'application/pdf');
      ctx.emitResult({ files: [file], summary: `Made a PDF with ${plural(entries.length, 'page')}.` });
      ctx.statement({ title: 'Images to PDF', lines: [{ label: 'Images', value: String(entries.length) }, { label: 'Page size', value: sizeSel.selectedOptions[0].text }, { label: 'Margin', value: marginSel.selectedOptions[0].text }, { label: 'Images in', value: formatBytes(entries.reduce((n, e) => n + e.file.size, 0)) }, { label: 'PDF out', value: formatBytes(file.size) }], total: { label: 'PAGES', value: String(entries.length) }, note: tookNote(job.elapsed()) });
    },
  });

  const move = (key: string, by: number) => {
    const i = entries.findIndex((x) => x.key === key);
    if (i + by < 0 || i + by >= entries.length) return;
    entries = moveItem(entries, i, i + by); shell.setFiles(entries.map((e) => e.file)); paint();
    announce(`${entries[i + by].file.name} moved to page ${i + by + 1}.`);
  };
  const remove = (key: string) => {
    const e = entries.find((x) => x.key === key);
    if (!e) return;
    URL.revokeObjectURL(e.url);
    entries = entries.filter((x) => x.key !== key); shell.setFiles(entries.map((x) => x.file)); paint();
    announce(`Removed ${e.file.name}.`);
  };
  const cards = new Map<string, HTMLElement>();
  function card(e: Entry) {
    let c = cards.get(e.key);
    if (c) return c;
    c = h('li', { class: 'pdfx-card', dataset: { key: e.key } },
      h('button', { type: 'button', class: 'pdfx-pick pdfx-handle', 'data-drag-handle': '', 'aria-label': `${e.file.name}. Use the arrow keys to move it.` },
        h('div', { class: 'pdfx-sheet', style: 'aspect-ratio: 3 / 4' }, h('img', { src: e.url, alt: e.file.name, style: 'width:100%;height:100%;object-fit:contain;background:#fff' })),
        h('span', { class: 'pdfx-label' }, h('span', { 'data-pos': '' }), h('span', { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, e.file.name))),
      h('div', { class: 'pdfx-tools' },
        h('button', { type: 'button', class: 'pdfx-tool', 'aria-label': `Move ${e.file.name} earlier`, onclick: () => move(e.key, -1) }, '←'),
        h('button', { type: 'button', class: 'pdfx-tool', 'aria-label': `Move ${e.file.name} later`, onclick: () => move(e.key, 1) }, '→'),
        h('button', { type: 'button', class: 'pdfx-tool', 'aria-label': `Remove ${e.file.name}`, onclick: () => remove(e.key) }, '×')));
    cards.set(e.key, c);
    return c;
  }
  function paint() {
    const keep = new Set(entries.map((e) => e.key));
    for (const [k, el] of cards) if (!keep.has(k)) { el.remove(); cards.delete(k); }
    entries.forEach((e, i) => {
      const el = card(e);
      el.querySelector('[data-pos]')!.textContent = `${i + 1}`;
      if (grid.children[i] !== el) grid.insertBefore(el, grid.children[i] || null);
    });
  }
  sortable({
    container: grid,
    describe: (k) => entries.find((e) => e.key === k)?.file.name || 'Image',
    onReorder: (keys) => { const by = new Map(entries.map((e) => [e.key, e])); entries = keys.map((k) => by.get(k)!); shell.setFiles(entries.map((e) => e.file)); paint(); },
  });
  shell.options.append(
    h('div', { class: 'panel' }, h('div', { class: 'grid-3' }, field('Page size', sizeSel), orientField, field('Margin', marginSel))),
    h('p', { class: 'muted', style: 'font-size:14px' }, 'Drag images into page order, or focus one and use the arrow keys.'),
    grid);
}
