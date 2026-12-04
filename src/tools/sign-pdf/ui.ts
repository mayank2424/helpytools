import type { ToolContext } from '../../kit/types';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h, field, input, button, segmented, checkbox, select, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt, pickFiles } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, pageSizes, closePdf } from '../merge-pdf/shared/pdfjs';
import { pageStage, boxId, type Stage } from '../merge-pdf/shared/stage';
import { defaultPlacement, formatDate, inkBounds } from './logic';

interface Sig { id: string; blob: Blob; url: string; w: number; h: number; label: string }

const canvasBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the signature image.'))), 'image/png'));

/** Drawing pad: pointer strokes, smoothed, exported trimmed with a transparent background. */
function sigPad(color: () => string) {
  const canvas = h('canvas', { 'aria-label': 'Signature drawing area. Draw with a mouse, finger or pen.', role: 'img' });
  const wrap = h('div', { class: 'pdfx-sigpad' }, canvas);
  const strokes: { x: number; y: number }[][] = [];
  let ratio = 1;
  const fit = () => {
    const r = wrap.getBoundingClientRect();
    ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(r.width * ratio)); canvas.height = Math.max(1, Math.round(r.height * ratio));
    redraw();
  };
  const redraw = () => {
    const g = canvas.getContext('2d')!;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = color(); g.lineWidth = 2.6 * ratio;
    for (const s of strokes) {
      g.beginPath();
      s.forEach((p, i) => {
        if (i === 0) g.moveTo(p.x * ratio, p.y * ratio);
        else { const q = s[i - 1]; g.quadraticCurveTo(q.x * ratio, q.y * ratio, ((q.x + p.x) / 2) * ratio, ((q.y + p.y) / 2) * ratio); }
      });
      if (s.length === 1) g.lineTo(s[0].x * ratio + 0.1, s[0].y * ratio);
      g.stroke();
    }
  };
  let cur: { x: number; y: number }[] | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    const r = canvas.getBoundingClientRect();
    cur = [{ x: e.clientX - r.left, y: e.clientY - r.top }]; strokes.push(cur); redraw();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!cur) return;
    const r = canvas.getBoundingClientRect();
    cur.push({ x: e.clientX - r.left, y: e.clientY - r.top }); redraw();
  });
  const end = () => { cur = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  const ro = new ResizeObserver(() => fit());
  ro.observe(wrap);
  return {
    el: wrap,
    clear: () => { strokes.length = 0; redraw(); },
    empty: () => strokes.length === 0,
    redraw,
    async export(): Promise<{ blob: Blob; w: number; h: number } | null> {
      const b = inkBounds(strokes.flat(), 6, canvas.width / ratio, canvas.height / ratio);
      if (!b) return null;
      const out = document.createElement('canvas');
      out.width = Math.round(b.w * ratio); out.height = Math.round(b.h * ratio);
      out.getContext('2d')!.drawImage(canvas, b.x * ratio, b.y * ratio, b.w * ratio, b.h * ratio, 0, 0, out.width, out.height);
      return { blob: await canvasBlob(out), w: b.w, h: b.h };
    },
  };
}

/** Typed signature: the site's Plex Sans, slanted, on a transparent PNG. */
async function typedSig(text: string, color: string): Promise<{ blob: Blob; w: number; h: number }> {
  await document.fonts?.load('500 96px "Plex Sans"').catch(() => undefined);
  const size = 96;
  const m = document.createElement('canvas').getContext('2d')!;
  m.font = `italic 500 ${size}px "Plex Sans", sans-serif`;
  const tw = m.measureText(text).width;
  const c = document.createElement('canvas');
  c.width = Math.ceil(tw + size * 0.8); c.height = Math.ceil(size * 1.5);
  const g = c.getContext('2d')!;
  g.font = m.font; g.fillStyle = color; g.textBaseline = 'alphabetic';
  g.setTransform(1, 0, -0.22, 1, size * 0.3, 0);
  g.fillText(text, size * 0.1, size * 1.1);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.strokeStyle = color; g.lineWidth = 2; g.globalAlpha = 0.5;
  g.beginPath(); g.moveTo(size * 0.2, size * 1.3); g.lineTo(c.width - size * 0.2, size * 1.3); g.stroke();
  return { blob: await canvasBlob(c), w: c.width / 4, h: c.height / 4 };
}

/** Uploaded image as PNG, optionally with near-white made transparent. */
async function uploadedSig(file: File, knockout: boolean): Promise<{ blob: Blob; w: number; h: number }> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new Error(`${file.name} could not be opened as an image. Use a PNG or JPG.`); }
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  if (knockout) {
    const d = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const l = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3;
      if (l > 225) d.data[i + 3] = 0; else if (l > 180) d.data[i + 3] = Math.round(d.data[i + 3] * (225 - l) / 45);
    }
    g.putImageData(d, 0, 0);
  }
  return { blob: await canvasBlob(c), w: c.width / 4, h: c.height / 4 };
}

export function mount(root: HTMLElement, ctx: ToolContext) {
  let doc: PDFDocumentProxy | null = null;
  let stage: Stage | null = null;
  const sigs: Sig[] = [];
  let active: Sig | null = null;
  let mode = 'draw';
  let ink = '#1b1a17';
  let upload: File | null = null;
  const slot = h('div', { class: 'stack' });
  const pad = sigPad(() => ink);
  const nameIn = input({ placeholder: 'Your name', autocomplete: 'name' });
  const knock = checkbox('Make a white background transparent', true);
  const upName = h('span', { class: 'muted', style: 'font-size:14px' }, 'No image chosen');
  const sigList = h('div', { class: 'pdfx-sigs', role: 'group', 'aria-label': 'Your signatures' });
  const dateOn = checkbox("Add today's date under each signature");
  const dateFmt = select([{ value: 'iso', label: '2026-12-31' }, { value: 'long', label: '31 December 2026' }, { value: 'us', label: '12/31/2026' }, { value: 'eu', label: '31/12/2026' }], 'iso');
  const placeBtn = button('Place on this page', () => place(), 'amber', { disabled: true });

  const drawBox = h('div', { class: 'stack' }, pad.el, h('div', { class: 'row' },
    segmented('Ink colour', [{ value: '#1b1a17', label: 'Black' }, { value: '#1c3f94', label: 'Blue' }], ink, (v) => { ink = v; pad.redraw(); }),
    button('Clear', () => pad.clear(), 'ghost', { class: 'btn--sm' })));
  const typeBox = h('div', { class: 'stack', hidden: true }, field('Type your name', nameIn, 'Set in the site font with a slant.'));
  const upBox = h('div', { class: 'stack', hidden: true }, h('div', { class: 'row' }, button('Choose PNG or JPG', async () => {
    const [f] = await pickFiles({ accept: ['image/png', 'image/jpeg', '.png', '.jpg', '.jpeg'] });
    if (f) { upload = f; upName.textContent = f.name; }
  }, 'ghost', { class: 'btn--sm' }), upName), knock);
  const modeSeg = segmented('Signature source', [{ value: 'draw', label: 'Draw' }, { value: 'type', label: 'Type' }, { value: 'upload', label: 'Upload' }], mode, (v) => {
    mode = v; drawBox.hidden = v !== 'draw'; typeBox.hidden = v !== 'type'; upBox.hidden = v !== 'upload';
  });

  const addSig = button('Save signature', async () => {
    try {
      let made: { blob: Blob; w: number; h: number } | null = null;
      if (mode === 'draw') { made = await pad.export(); if (!made) { ctx.error('Draw your signature in the box first.'); return; } }
      else if (mode === 'type') { const t = nameIn.value.trim(); if (!t) { ctx.error('Type your name first.'); return; } made = await typedSig(t, ink); }
      else { if (!upload) { ctx.error('Choose an image of your signature first.'); return; } made = await uploadedSig(upload, knock.input.checked); }
      ctx.error(null);
      const s: Sig = { id: boxId(), blob: made.blob, url: URL.createObjectURL(made.blob), w: made.w, h: made.h, label: `Signature ${sigs.length + 1}` };
      sigs.push(s); active = s; paintSigs();
      if (mode === 'draw') pad.clear();
      announce(`${s.label} saved. Press Place on this page to put it on the PDF.`);
    } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); }
  }, 'ghost');

  function paintSigs() {
    sigList.replaceChildren(...sigs.map((s) => h('button', {
      type: 'button', class: `pdfx-sig${s === active ? ' is-selected' : ''}`, 'aria-pressed': String(s === active), 'aria-label': `Use ${s.label}`,
      onclick: () => { active = s; paintSigs(); },
    }, h('img', { src: s.url, alt: s.label }))));
    placeBtn.disabled = !active || !stage;
  }

  function place() {
    if (!stage || !active) return;
    const pg = stage.page();
    const sz = stage.size(pg);
    const r = defaultPlacement(sz.width, sz.height, active.w, active.h);
    const n = stage.boxes.filter((b) => b.page === pg).length;
    stage.boxes.push({ id: boxId(), page: pg, x: r.x, y: Math.max(0, r.y - n * 18), w: r.w, h: r.h, kind: 'sign', img: active.url, label: `${active.label} on page ${pg}`, keepAspect: true, caption: dateOn.input.checked ? formatDate(new Date(), dateFmt.value as 'iso') : undefined, ref: active.id });
    stage.redraw(); paintCount();
    announce(`Placed ${active.label} on page ${pg}. Drag it, or focus it and use the arrow keys.`);
  }
  const count = h('p', { class: 'mono muted', style: 'font-size:14px', 'aria-live': 'polite' });
  const paintCount = () => { const n = stage?.boxes.length || 0; count.textContent = n ? `${plural(n, 'signature')} placed.` : 'No signatures placed yet.'; };
  const refreshCaptions = () => {
    if (!stage) return;
    for (const b of stage.boxes) b.caption = dateOn.input.checked ? formatDate(new Date(), dateFmt.value as 'iso') : undefined;
    stage.redraw();
  };
  dateOn.input.addEventListener('change', refreshCaptions);
  dateFmt.addEventListener('change', refreshCaptions);

  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop the PDF to sign', actionLabel: 'Save signed PDF',
    async onFiles(files) {
      stage?.destroy(); stage = null; void closePdf(doc); doc = null; slot.replaceChildren();
      if (!files[0]) { paintSigs(); return; }
      doc = await openPdf(files[0], files[0].name);
      const sizes = await pageSizes(doc);
      stage = pageStage({ doc, sizes, onChange: paintCount });
      slot.append(stage.el, count);
      paintSigs(); paintCount();
    },
    validate: () => (!stage?.boxes.length ? 'Place at least one signature on the PDF first.' : null),
    async run(files, job) {
      const f = files[0];
      const used = new Set(stage!.boxes.map((b) => b.ref!));
      const list = await Promise.all(sigs.filter((s) => used.has(s.id)).map(async (s) => ({ id: s.id, png: await s.blob.arrayBuffer() })));
      const date = dateOn.input.checked ? formatDate(new Date(), dateFmt.value as 'iso') : undefined;
      const places = stage!.boxes.map((b) => ({ sig: b.ref!, page: b.page, x: b.x, y: b.y, w: b.w, h: b.h, date }));
      const bytes = await f.arrayBuffer();
      const out = await runJob<ArrayBuffer>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), { bytes, name: f.name, sigs: list, places },
        { signal: job.signal, onProgress: job.progress, transfer: [bytes, ...list.map((l) => l.png)] });
      const file = makeFile(out, renameExt(f.name, 'pdf', '-signed'), 'application/pdf');
      const pagesUsed = new Set(places.map((p) => p.page)).size;
      ctx.emitResult({ files: [file], summary: `Placed ${plural(places.length, 'signature')} on ${plural(pagesUsed, 'page')}.` });
      ctx.statement({ title: 'Signing statement', lines: [{ label: 'File', value: f.name }, { label: 'Pages signed', value: String(pagesUsed) }, { label: 'Date stamp', value: date || 'none' }, { label: 'Size', value: formatBytes(file.size) }], total: { label: 'SIGNATURES', value: String(places.length) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.options.append(h('div', { class: 'panel stack' },
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Your signature'), modeSeg), drawBox, typeBox, upBox,
    h('div', { class: 'row' }, addSig), sigList,
    h('div', { class: 'row' }, dateOn, h('div', { style: 'min-width:180px' }, field('Date format', dateFmt))),
    h('div', { class: 'row' }, placeBtn)));
  shell.stage.append(slot);
  paintSigs();
}
