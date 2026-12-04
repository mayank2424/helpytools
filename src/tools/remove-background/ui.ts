import type { ToolContext } from '../../kit/types';
import { h, field, button, dropZone, segmented, input, range, announce, objectUrlSlot } from '../../kit/dom';
import { engineGate } from '../../kit/engine';
import { renameExt } from '../../kit/files';
import { formatBytes, formatDuration } from '../../kit/format';
import { isAbort } from '../../kit/job';
import { progressEta } from '../convert-video/common';
import { ModelWorker } from '../transcribe-audio/model-client';
import { flatten, parseHex, clearShare } from './logic';
import type { CutIn, CutOut } from './worker';

const NAME = 'Background model';
const MB = 56;

const CSS = `
.rb .rb-compare{position:relative;margin:0 auto;max-width:100%;border:1px solid var(--rule);border-radius:8px;overflow:hidden;background:var(--paper-2)}
.rb .rb-compare img,.rb .rb-compare canvas{display:block;width:100%;height:auto}
.rb .rb-after{position:absolute;inset:0;background-color:#fff;background-image:linear-gradient(45deg,#d9d9d9 25%,transparent 25%),linear-gradient(-45deg,#d9d9d9 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#d9d9d9 75%),linear-gradient(-45deg,transparent 75%,#d9d9d9 75%);background-size:20px 20px;background-position:0 0,0 10px,10px -10px,-10px 0}
.rb .rb-after canvas{width:100%;height:100%}
.rb .rb-line{position:absolute;top:0;bottom:0;width:2px;background:var(--amber);pointer-events:none}
.rb .rb-labels{display:flex;justify-content:space-between;font:12px/1 var(--mono);color:var(--muted)}
.rb .rb-color{width:56px;height:44px;padding:2px;border:1px solid var(--rule-strong);border-radius:6px;background:var(--card)}
`;

const model = new ModelWorker<CutIn, CutOut>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));

export function mount(root: HTMLElement, ctx: ToolContext) {
  let file: File | null = null;
  let cut: CutOut | null = null;
  let ready = false;
  let ctrl: AbortController | null = null;
  let bg = 'transparent';
  let ms = 0;

  const gate = engineGate(NAME, MB, (onProgress) => model.load(onProgress));
  const waiting = h('p', { class: 'notice', hidden: true });
  const prog = progressEta();
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });

  const slot = objectUrlSlot();
  const before = h('img', { alt: 'The original picture' }) as HTMLImageElement;
  const canvas = h('canvas', { role: 'img', 'aria-label': 'The picture with the background removed' }) as HTMLCanvasElement;
  const after = h('div', { class: 'rb-after' }, canvas);
  const line = h('div', { class: 'rb-line', 'aria-hidden': 'true' });
  const compare = h('div', { class: 'rb-compare' }, before, after, line);
  const slider = range(0, 100, 1, 50, (v) => setSplit(v));
  slider.setAttribute('aria-label', 'Compare before and after');
  const view = h('div', { class: 'stack', hidden: true }, compare,
    field('Compare: drag to see before and after', slider), h('div', { class: 'rb-labels', 'aria-hidden': 'true' }, h('span', null, 'Before'), h('span', null, 'After')));
  const setSplit = (v: number) => { after.style.clipPath = `inset(0 0 0 ${v}%)`; line.style.left = `${v}%`; };
  setSplit(50);

  const color = input({ type: 'color', value: '#ffffff', class: 'rb-color', 'aria-label': 'Custom background colour' }) as HTMLInputElement;
  color.hidden = true;
  const bgPick = segmented('Background', [
    { value: 'transparent', label: 'Transparent' }, { value: '#ffffff', label: 'White' }, { value: '#000000', label: 'Black' }, { value: 'custom', label: 'Colour' },
  ], 'transparent', (v) => { bg = v; color.hidden = v !== 'custom'; render(); });
  color.addEventListener('input', () => render());
  const opts = h('div', { class: 'row', hidden: true }, field('Background', bgPick), color);

  gate.ready.then(() => { ready = true; waiting.hidden = true; if (file && !cut) run(); });

  const drop = dropZone({
    accept: ctx.meta.accepts, label: 'Drop a photo', hint: 'PNG, JPEG or WebP, or paste one. Nothing is uploaded.',
    onFiles: (f) => take(f[0]),
    onReject: (bad) => ctx.error(`${bad[0].name} is not a picture this tool opens. Choose a PNG, JPEG or WebP image.`),
  });

  function take(f: File) {
    file = f; cut = null; ctx.reset(); ctx.error(null); view.hidden = true; opts.hidden = true;
    if (!ready) { waiting.hidden = false; waiting.textContent = `${f.name} is ready. Download the ${NAME.toLowerCase()} above to start.`; return; }
    run();
  }

  const bgColor = (): [number, number, number] | null => (bg === 'transparent' ? null : parseHex(bg === 'custom' ? color.value : bg));

  /** Draw the cut-out with the chosen background and publish the PNG. */
  function render() {
    if (!cut || !file) return;
    const c = bgColor();
    canvas.width = cut.width; canvas.height = cut.height;
    const px = c ? flatten(cut.rgba, c) : cut.rgba;
    canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px), cut.width, cut.height), 0, 0);
    const src = file;
    canvas.toBlob((blob) => {
      if (!blob || src !== file) return;
      const out = new File([blob], renameExt(src.name, 'png', '-cutout'), { type: 'image/png' });
      ctx.emitResult({ files: [out], summary: `${out.name}: ${cut!.width} x ${cut!.height}, ${c ? 'solid background' : 'transparent background'}, ${formatBytes(out.size)}.` });
      ctx.statement({
        title: 'Background statement',
        lines: [
          { label: 'File', value: src.name.length > 28 ? `${src.name.slice(0, 25)}...` : src.name },
          { label: 'Size', value: `${cut!.width} x ${cut!.height}` },
          { label: 'Background', value: c ? (bg === 'custom' ? color.value : bg) : 'transparent' },
          { label: 'Removed', value: `${Math.round(clearShare(cut!.rgba) * 100)}% of the picture` },
          { label: 'Model', value: 'ISNet (quint8)' },
          { label: 'Time', value: formatDuration(ms) },
        ],
        total: { label: 'OUTPUT', value: formatBytes(out.size) },
        note: 'Cut out on this device. Nothing was uploaded.',
      });
    }, 'image/png');
  }

  async function run() {
    if (!file || !ready) return;
    const f = file;
    ctx.reset(); ctx.error(null);
    ctrl = new AbortController(); cancel.hidden = false; drop.hidden = true;
    prog.start('Finding the subject');
    const t0 = performance.now();
    try {
      const r = await model.run({ file: f, name: f.name }, { signal: ctrl.signal, onProgress: (p, l) => prog.set(p, l || 'Removing the background') });
      if (f !== file) return;
      ms = performance.now() - t0;
      cut = r;
      before.src = slot(f);
      compare.style.width = `min(100%, ${Math.round(480 * (r.width / r.height))}px)`;
      view.hidden = false; opts.hidden = false;
      render();
      if (clearShare(r.rgba) < 0.02) ctx.error('No background was found to remove. The model kept the whole picture, so try a photo where the subject stands out.');
      announce('Background removed. The PNG is ready to download.');
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
      else announce('Cancelled.');
    } finally { prog.hide(); cancel.hidden = true; drop.hidden = false; ctrl = null; }
  }

  root.classList.add('rb');
  root.append(h('style', null, CSS), gate.el, drop, waiting, h('div', { class: 'row' }, cancel), prog.el, view, opts);
  if (ctx.initialFiles[0]) take(ctx.initialFiles[0]);
}
