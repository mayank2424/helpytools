import type { ToolContext } from '../../kit/types';
import { h, field, button, dropZone, segmented, announce, objectUrlSlot } from '../../kit/dom';
import { engineGate } from '../../kit/engine';
import { renameExt } from '../../kit/files';
import { formatBytes, formatDuration } from '../../kit/format';
import { isAbort } from '../../kit/job';
import { progressEta } from '../convert-video/common';
import { ModelWorker } from '../transcribe-audio/model-client';
import { outputSize } from './logic';
import { SR_MB } from './files';
import type { UpIn, UpOut } from './worker';

const NAME = 'Upscale model';

const CSS = `
.up .up-pair{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.up .up-pair figure{margin:0;display:flex;flex-direction:column;gap:6px;min-width:0}
.up .up-pair img{width:100%;height:auto;image-rendering:auto;background:var(--paper-2);border:1px solid var(--rule);border-radius:8px}
.up .up-pair figcaption{font:12px/1.3 var(--mono);color:var(--muted)}
@media (max-width:560px){.up .up-pair{grid-template-columns:1fr}}
`;

const model = new ModelWorker<UpIn, UpOut>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));

export function mount(root: HTMLElement, ctx: ToolContext) {
  let file: File | null = null;
  let dims: { w: number; h: number } | null = null;
  let scale: 2 | 4 = 2;
  let ready = false;
  let busy = false;
  let ctrl: AbortController | null = null;

  const gate = engineGate(NAME, SR_MB, (onProgress) => model.load(onProgress));
  const info = h('p', { class: 'muted', role: 'status', 'data-up-info': '' });
  const prog = progressEta();
  const go = button('Upscale', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const beforeSlot = objectUrlSlot();
  const afterSlot = objectUrlSlot();
  const beforeImg = h('img', { alt: 'The original picture, shown at the same width' }) as HTMLImageElement;
  const afterImg = h('img', { alt: 'The upscaled picture' }) as HTMLImageElement;
  const beforeCap = h('figcaption');
  const afterCap = h('figcaption');
  const pair = h('div', { class: 'up-pair', hidden: true }, h('figure', null, beforeImg, beforeCap), h('figure', null, afterImg, afterCap));

  const paint = () => {
    go.disabled = !file || !dims || !ready || busy;
    if (!file || !dims) { info.textContent = ''; return; }
    const o = outputSize(dims.w, dims.h, scale);
    if (o.problem) { info.textContent = o.problem; go.disabled = true; return; }
    info.textContent = `${file.name}: ${dims.w} x ${dims.h} to ${o.width} x ${o.height} pixels.${ready ? '' : ` Download the ${NAME.toLowerCase()} above to start.`}`;
  };
  gate.ready.then(() => { ready = true; paint(); });

  const scalePick = segmented('Scale', [{ value: '2', label: '2x' }, { value: '4', label: '4x' }], '2', (v) => { scale = v === '4' ? 4 : 2; paint(); });

  const drop = dropZone({
    accept: ctx.meta.accepts, label: 'Drop a picture to enlarge', hint: 'PNG, JPEG, WebP, GIF or BMP, or paste one. Nothing is uploaded.',
    onFiles: (f) => take(f[0]),
    onReject: (bad) => ctx.error(`${bad[0].name} is not a picture this tool opens. Choose a PNG, JPEG, WebP, GIF or BMP image.`),
  });

  async function take(f: File) {
    ctx.reset(); ctx.error(null); pair.hidden = true;
    file = f; dims = null;
    let bmp: ImageBitmap | null = null;
    try { bmp = await createImageBitmap(f); } catch { /* reported below */ }
    if (!bmp) { file = null; paint(); ctx.error(`${f.name} could not be opened as an image. It may be damaged. Choose a PNG, JPEG, WebP, GIF or BMP file.`); return; }
    dims = { w: bmp.width, h: bmp.height };
    bmp.close();
    paint();
  }

  async function run() {
    if (!file || !dims || !ready) return;
    const f = file;
    ctx.reset(); ctx.error(null); pair.hidden = true;
    busy = true; paint();
    ctrl = new AbortController(); cancel.hidden = false;
    prog.start('Upscaling');
    const t0 = performance.now();
    try {
      const r = await model.run({ file: f, name: f.name, scale }, { signal: ctrl.signal, onProgress: (p, l) => prog.set(p, l || 'Upscaling') });
      const out = new File([r.png], renameExt(f.name, 'png', `-${scale}x`), { type: 'image/png' });
      beforeImg.src = beforeSlot(f); afterImg.src = afterSlot(out);
      beforeCap.textContent = `Before: ${r.srcWidth} x ${r.srcHeight}`;
      afterCap.textContent = `After: ${r.width} x ${r.height}`;
      pair.hidden = false;
      ctx.emitResult({ files: [out], summary: `${out.name}: ${r.width} x ${r.height} pixels, ${formatBytes(out.size)}.` });
      ctx.statement({
        title: 'Upscale statement',
        lines: [
          { label: 'File', value: f.name.length > 28 ? `${f.name.slice(0, 25)}...` : f.name },
          { label: 'Size', value: `${r.srcWidth} x ${r.srcHeight} to ${r.width} x ${r.height}` },
          { label: 'Scale', value: scale === 4 ? '4x (2x model, two passes)' : '2x' },
          { label: 'Model', value: 'Swin2SR lightweight x2' },
          { label: 'Time', value: formatDuration(performance.now() - t0) },
        ],
        total: { label: 'OUTPUT', value: formatBytes(out.size) },
        note: 'Upscaled on this device. Nothing was uploaded.',
      });
      announce(`Upscaled to ${r.width} by ${r.height} pixels.`);
    } catch (e) {
      if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e));
      else announce('Cancelled.');
    } finally { busy = false; ctrl = null; prog.hide(); cancel.hidden = true; paint(); }
  }

  root.classList.add('up');
  root.append(h('style', null, CSS), gate.el, drop, info, field('Scale', scalePick), h('div', { class: 'row' }, go, cancel), prog.el, pair);
  if (ctx.initialFiles[0]) take(ctx.initialFiles[0]);
}
