import type { ToolContext } from '../../kit/types';
import { h, field, select, button, input, checkbox, announce } from '../../kit/dom';
import { imageQueue, imageStyles, runControls, runPipeline, finishBatch, loadBitmap, valueRange, isAbort, type Loaded } from '../convert-image/client';
import { FORMAT_INFO, LOSSY, type OutFormat } from '../convert-image/formats';
import { rotatedSize } from '../convert-image/geometry';
import { turnOps, describeTurn, totalDegrees, ORIENTATION_WORDS, type Turn } from './logic';

/** PRESET keys: `flip` ('h' flips left to right, 'v' flips top to bottom, as the starting turn). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  const turn: Turn = { quarter: 0, flipH: ctx.preset.flip === 'h', flipV: ctx.preset.flip === 'v', angle: 0 };
  let out: OutFormat | 'same' = 'same';
  let quality = 92;
  let cur: Loaded | null = null;
  const canvas = h('canvas', { role: 'img', 'aria-label': 'Preview of the turned image', style: 'max-height:56vh;width:auto;max-width:100%' });
  const desc = h('p', { class: 'mono', style: 'font-size:13px', 'aria-live': 'polite' });
  const orient = h('p', { class: 'muted', style: 'font-size:14px' });
  const preview = h('div', { class: 'panel stack', hidden: true }, h('div', { class: 'preview', style: 'min-height:160px;padding:12px' }, canvas), desc, orient);

  const draw = () => {
    if (!cur) return;
    const deg = totalDegrees(turn);
    const scale = Math.min(1, 900 / Math.max(cur.width, cur.height));
    const w = cur.width * scale, hh = cur.height * scale;
    const s = rotatedSize(w, hh, deg);
    canvas.width = s.width; canvas.height = s.height;
    const g = canvas.getContext('2d')!;
    if (fillOn.input.checked || out === 'jpeg' || out === 'bmp') { g.fillStyle = fill.value; g.fillRect(0, 0, s.width, s.height); }
    g.translate(s.width / 2, s.height / 2);
    g.rotate((deg * Math.PI) / 180);
    g.scale(turn.flipH ? -1 : 1, turn.flipV ? -1 : 1);
    g.drawImage(cur.bitmap, -w / 2, -hh / 2, w, hh);
    desc.textContent = describeTurn(turn);
    canvas.setAttribute('aria-label', `Preview: ${desc.textContent}`);
  };
  const show = async (file: File) => {
    try {
      const img = await loadBitmap(file, { max: 1200 });
      cur?.bitmap.close(); cur = img; preview.hidden = false; draw();
      orient.textContent = '';
      if (/jpe?g|heic|heif|tiff?|webp|png$/i.test(file.name)) {
        const exifr = (await import('exifr')).default;
        const o = await exifr.orientation(file).catch(() => undefined);
        orient.textContent = o && o !== 1 ? `This file is stored ${ORIENTATION_WORDS[o] || 'turned'} and has an EXIF tag to turn it back. It is shown upright here, and saving makes that permanent.` : '';
      }
    } catch (e) { preview.hidden = true; ctx.error(e instanceof Error ? e.message : String(e)); }
  };
  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, label: 'Drop images to rotate', onChange: (f) => { controls.setEnabled(f.length > 0); if (!f.length) preview.hidden = true; }, onSelect: (f) => void show(f) });

  const angle = valueRange('Fine angle', -45, 45, 0.5, 0, (v) => { turn.angle = v; draw(); }, '°', 'Straighten a tilted horizon.');
  const step = (q: number) => () => { turn.quarter += q; draw(); announce(describeTurn(turn)); };
  const flipH = button('Flip left to right', () => { turn.flipH = !turn.flipH; flipH.setAttribute('aria-pressed', String(turn.flipH)); draw(); }, 'ghost', { 'aria-pressed': String(turn.flipH) });
  const flipV = button('Flip top to bottom', () => { turn.flipV = !turn.flipV; flipV.setAttribute('aria-pressed', String(turn.flipV)); draw(); }, 'ghost', { 'aria-pressed': String(turn.flipV) });
  const reset = button('Reset', () => { Object.assign(turn, { quarter: 0, flipH: false, flipV: false, angle: 0 }); angle.set(0); flipH.setAttribute('aria-pressed', 'false'); flipV.setAttribute('aria-pressed', 'false'); draw(); }, 'ghost');
  const fillOn = checkbox('Fill corners with a colour', false, () => { fillField.hidden = !fillOn.input.checked; draw(); });
  const fill = input({ type: 'color', value: '#ffffff' });
  fill.addEventListener('input', draw);
  const fillField = field('Corner colour', fill);
  fillField.hidden = true;
  const fmt = select([{ value: 'same', label: 'Keep format' }, ...(['jpeg', 'png', 'webp', 'avif'] as OutFormat[]).map((f) => ({ value: f, label: FORMAT_INFO[f].label }))], 'same', (v) => { out = v as OutFormat; q.hidden = out !== 'same' && !LOSSY.includes(out); draw(); });
  const q = valueRange('Quality', 1, 100, 1, quality, (v) => (quality = v));

  const controls = runControls('Save rotated', async (signal, prog) => {
    ctx.reset();
    const inputs = [...queue.files];
    const t0 = performance.now();
    try {
      const { results, errors } = await runPipeline(inputs, { ops: turnOps(turn, fillOn.input.checked ? fill.value : null), out, encode: { quality, optimize: true, background: hexToRgb(fill.value) } }, { signal, onProgress: (p, l) => prog.set(p, l) });
      finishBatch(ctx, { title: 'Rotation statement', results, inputs, errors, files: [], t0, suffix: '-rotated', note: `${describeTurn(turn)}.`,
        summary: () => `${describeTurn(turn)}: ${results.filter((r) => r.ok).length} of ${inputs.length} saved.`, lineNote: (r) => `${r.width}×${r.height}` });
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });
  controls.setEnabled(false);

  root.append(...[imageStyles()].filter(Boolean) as Node[], queue.el,
    h('div', { class: 'panel stack' },
      h('div', { class: 'row' }, button('Rotate left', step(-1), 'ghost'), button('Rotate right', step(1), 'ghost'), button('Rotate 180°', step(2), 'ghost'), flipH, flipV, reset),
      h('div', { class: 'im-opts' }, angle, field('Output format', fmt), q),
      h('div', { class: 'row', style: 'align-items:flex-end' }, fillOn, fillField)),
    preview, controls.el);
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => { cur?.bitmap.close(); queue.destroy(); };
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16) || 0xffffff;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
