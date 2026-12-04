import type { ToolContext } from '../../kit/types';
import { h, field, select, input, segmented, announce } from '../../kit/dom';
import { formatBytes, formatDuration } from '../../kit/format';
import { makeFile, renameExt } from '../../kit/files';
import { imageQueue, imageStyles, loadBitmap, valueRange, runControls, isAbort } from '../convert-image/client';
import { roundRect } from '../image-editor/render';
import { colorChoice, WIDGET_CSS } from '../image-editor/widgets';
import { GRADIENTS, SIZES, layout, shadowFor, type Frame, type Layout } from './logic';

const CSS = `
.sf-stage { display: grid; place-items: center; padding: 12px; border: 1px solid var(--rule); border-radius: var(--radius); background: repeating-conic-gradient(var(--paper-2) 0% 25%, var(--card) 0% 50%) 50% / 20px 20px; }
.sf-stage canvas { display: block; max-width: 100%; max-height: min(62vh, 680px); width: auto; height: auto; }
.sf-bgs { display: flex; flex-wrap: wrap; gap: 6px; }
.sf-bg { width: 44px; height: 44px; border-radius: 8px; border: 1.5px solid var(--rule-strong); padding: 0; cursor: pointer; }
.sf-bg[aria-pressed=true] { border-color: var(--ink); box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--ink); }
.sf-bg:focus-visible { outline: 2px solid var(--focus); outline-offset: 3px; }
.sf-seg .seg { display: flex; } .sf-seg .seg button { flex: 1 1 0; min-height: 44px; padding: 0 8px; }
`;

interface Opts { bg: 'gradient' | 'solid' | 'none'; grad: string; solid: string; pad: number; radius: number; shadow: 'none' | 'soft' | 'strong'; frame: Frame; dark: boolean; address: string; size: string }

/** Draw the framed screenshot at `k` times the layout size. */
function drawFramed(g: CanvasRenderingContext2D, img: CanvasImageSource, L: Layout, o: Opts, k: number) {
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, L.width, L.height);
  if (o.bg === 'gradient') {
    const stops = (GRADIENTS.find((x) => x.id === o.grad) || GRADIENTS[0]).stops;
    const gr = g.createLinearGradient(0, 0, L.width, L.height);
    gr.addColorStop(0, stops[0]); gr.addColorStop(1, stops[1]);
    g.fillStyle = gr; g.fillRect(0, 0, L.width, L.height);
  } else if (o.bg === 'solid') { g.fillStyle = o.solid; g.fillRect(0, 0, L.width, L.height); }
  const w = L.window;
  const r = (o.radius / 1000) * Math.max(w.w, w.h);
  const barBg = o.dark ? '#2A2824' : '#ECE7DC';
  const sh = shadowFor(o.shadow, w);
  if (sh) {
    g.save();
    g.shadowColor = `rgba(20, 18, 14, ${sh.alpha})`; g.shadowBlur = sh.blur * k; g.shadowOffsetY = sh.y * k;
    roundRect(g, w.x, w.y, w.w, w.h, r);
    g.fillStyle = L.bar ? barBg : '#FFFFFF'; g.fill();
    g.restore();
  }
  g.save();
  roundRect(g, w.x, w.y, w.w, w.h, r);
  g.clip();
  if (L.bar) {
    g.fillStyle = barBg; g.fillRect(w.x, w.y, w.w, L.bar);
    const b = L.bar, cy = w.y + b / 2;
    const dot = o.frame === 'mac' ? b * 0.14 : b * 0.11;
    const gap = dot * 3.1;
    ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => { g.beginPath(); g.arc(w.x + b * 0.55 + dot + i * gap, cy, dot, 0, Math.PI * 2); g.fillStyle = c; g.fill(); });
    if (o.frame === 'browser') {
      const left = w.x + b * 0.55 + dot * 2 + gap * 2 + b * 0.5, right = w.x + w.w - b * 0.5;
      const pw = Math.min(right - left, w.w * 0.6), ph = b * 0.56;
      const px = Math.max(left, w.x + (w.w - pw) / 2);
      if (right - px > b) {
        roundRect(g, px, cy - ph / 2, Math.min(pw, right - px), ph, ph / 2);
        g.fillStyle = o.dark ? '#3A362E' : '#FBF9F4'; g.fill();
        if (o.address.trim()) {
          g.fillStyle = o.dark ? '#CFC8B8' : '#5C574C';
          g.font = `400 ${Math.round(b * 0.28)}px system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(o.address.trim(), px + Math.min(pw, right - px) / 2, cy, Math.min(pw, right - px) - ph);
        }
      }
    } else if (o.frame === 'mac' && o.address.trim()) {
      g.fillStyle = o.dark ? '#CFC8B8' : '#4A463D';
      g.font = `600 ${Math.round(b * 0.36)}px system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(o.address.trim(), w.x + w.w / 2, cy, w.w * 0.5);
    }
  }
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, L.shot.x, L.shot.y, L.shot.w, L.shot.h);
  g.restore();
}

const FRAMES: Frame[] = ['none', 'browser', 'mac'];

/** PRESET keys: `frame` ('none', 'browser' or 'mac', the starting window frame). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const frame0 = FRAMES.includes(ctx.preset.frame as Frame) ? (ctx.preset.frame as Frame) : 'mac';
  const o: Opts = { bg: 'gradient', grad: 'amber', solid: '#1B1A17', pad: 8, radius: 12, shadow: 'soft', frame: frame0, dark: false, address: '', size: 'auto' };
  let cur: { file: File; bmp: ImageBitmap } | null = null;
  let token = 0;
  const canvas = h('canvas', { role: 'img', 'aria-label': 'Preview of the framed screenshot' }) as HTMLCanvasElement;
  const stage = h('div', { class: 'sf-stage', hidden: true }, canvas);
  const info = h('p', { class: 'muted mono', style: 'font-size:13px;margin:0', 'aria-live': 'polite' });

  const lay = () => layout(cur!.bmp.width, cur!.bmp.height, o.frame, o.pad, SIZES.find((s) => s.id === o.size)?.size || null);
  let raf = 0;
  const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paintNow(); }); };
  const paintNow = () => {
    {
      if (!cur) return;
      const L = lay();
      const k = Math.min(1, 1400 / Math.max(L.width, L.height));
      canvas.width = Math.max(1, Math.round(L.width * k)); canvas.height = Math.max(1, Math.round(L.height * k));
      drawFramed(canvas.getContext('2d')!, cur.bmp, L, o, k);
      info.textContent = `Exports ${Math.round(L.width)} × ${Math.round(L.height)} PNG.`;
    }
  };
  const set = (p: Partial<Opts>) => { Object.assign(o, p); sync(); paint(); };

  const show = async (file: File) => {
    const my = ++token;
    try {
      const img = await loadBitmap(file);
      if (my !== token) { img.bitmap.close(); return; }
      cur?.bmp.close();
      cur = { file, bmp: img.bitmap };
      canvas.setAttribute('aria-label', `Preview of ${file.name} framed`);
      paintNow(); stage.hidden = false; controls.setEnabled(true);
    } catch (e) {
      if (my !== token) return;
      cur = null; stage.hidden = true; controls.setEnabled(false);
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  };

  const bgSeg = segmented('Background', [{ value: 'gradient', label: 'Gradient' }, { value: 'solid', label: 'Solid' }, { value: 'none', label: 'Transparent' }], o.bg, (v) => set({ bg: v as Opts['bg'] }));
  const gradBtns = GRADIENTS.map((gr) => h('button', { type: 'button', class: 'sf-bg', 'aria-label': gr.label, title: gr.label, 'aria-pressed': 'false', style: `background:linear-gradient(135deg, ${gr.stops[0]}, ${gr.stops[1]})`, onclick: () => set({ grad: gr.id }) }));
  const gradField = h('div', { class: 'field' }, h('span', { class: 'label', id: 'sf-grad' }, 'Gradient'), h('div', { class: 'sf-bgs', role: 'group', 'aria-labelledby': 'sf-grad' }, gradBtns));
  const solid = colorChoice('Colour', o.solid, (c) => set({ solid: c }));
  const pad = valueRange('Padding', 0, 25, 0.5, o.pad, (v) => set({ pad: v }), '%');
  const radius = valueRange('Corners', 0, 40, 1, o.radius, (v) => set({ radius: v }));
  const shadow = segmented('Shadow', [{ value: 'none', label: 'None' }, { value: 'soft', label: 'Soft' }, { value: 'strong', label: 'Strong' }], o.shadow, (v) => set({ shadow: v as Opts['shadow'] }));
  const frame = segmented('Window frame', [{ value: 'none', label: 'None' }, { value: 'browser', label: 'Browser' }, { value: 'mac', label: 'macOS' }], o.frame, (v) => set({ frame: v as Frame }));
  const theme = segmented('Frame colour', [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }], 'light', (v) => set({ dark: v === 'dark' }));
  const address = input({ type: 'text', placeholder: 'example.com', autocomplete: 'off', spellcheck: 'false' });
  address.addEventListener('input', () => set({ address: address.value }));
  const addrField = field('Address or title', address, 'Shown in the frame. Leave empty for none.');
  const sizeSel = select(SIZES.map((s) => ({ value: s.id, label: s.label })), o.size, (v) => set({ size: v }));
  const seg = (label: string, el: HTMLElement) => h('div', { class: 'field sf-seg' }, h('span', { class: 'label' }, label), el);
  const themeField = seg('Frame colour', theme);
  function sync() {
    gradBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(GRADIENTS[i].id === o.grad)));
    gradField.hidden = o.bg !== 'gradient';
    solid.el.hidden = o.bg !== 'solid';
    addrField.hidden = o.frame === 'none';
    themeField.hidden = o.frame === 'none';
  }

  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, label: 'Drop or paste a screenshot', multiple: false, onChange: (f) => { if (!f.length) { cur = null; stage.hidden = true; controls.setEnabled(false); } }, onSelect: (f) => void show(f) });

  const controls = runControls('Export PNG', async (signal, prog) => {
    if (!cur) return;
    ctx.reset(); ctx.error(null);
    const t0 = performance.now();
    const L = lay();
    const W = Math.round(L.width), H = Math.round(L.height);
    if (W * H > 64_000_000) { ctx.error(`That would be ${W} × ${H}, too large to draw. Pick a preset size or less padding.`); return; }
    prog.busy('Drawing');
    try {
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      if (!g) throw new Error('This browser could not make a canvas that large. Pick a preset size.');
      drawFramed(g, cur.bmp, L, o, 1);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
      if (signal.aborted) return;
      if (!blob) throw new Error('The PNG could not be written. Try a smaller size.');
      const file = makeFile(blob, renameExt(cur.file.name, 'png', '-framed'), 'image/png');
      const summary = `${W} × ${H} PNG, ${formatBytes(file.size)}.`;
      ctx.emitResult({ files: [file], summary });
      ctx.statement({
        title: 'Frame statement',
        lines: [
          { label: 'Screenshot', value: `${cur.bmp.width} × ${cur.bmp.height}` },
          { label: 'Background', value: o.bg === 'gradient' ? `${GRADIENTS.find((x) => x.id === o.grad)!.label} gradient` : o.bg === 'solid' ? `solid ${o.solid}` : 'transparent' },
          { label: 'Frame', value: o.frame === 'none' ? 'none' : `${o.frame === 'mac' ? 'macOS' : 'browser'}, ${o.dark ? 'dark' : 'light'}` },
          { label: 'Padding, corners', value: `${o.pad}%, ${o.radius}` },
          { label: 'Shadow', value: o.shadow },
        ],
        total: { label: 'OUTPUT', value: `${W} × ${H} PNG, ${formatBytes(file.size)}` },
        note: `Took ${formatDuration(performance.now() - t0)}.`,
      });
      announce(`Framed. ${summary}`);
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });

  root.append(h('style', null, CSS + WIDGET_CSS), ...[imageStyles()].filter(Boolean) as Node[],
    h('div', { class: 'stack' }, queue.el, stage, info,
      h('div', { class: 'panel stack' },
        field('Output size', sizeSel),
        seg('Background', bgSeg), gradField, solid.el,
        h('div', { class: 'grid-2' }, pad, radius),
        seg('Shadow', shadow), seg('Window frame', frame), themeField, addrField),
      controls.el));
  sync();
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles.slice(0, 1));
  return () => { queue.destroy(); cur?.bmp.close(); token++; };
}
