import type { ToolContext } from '../../kit/types';
import { h, field, segmented, button, input } from '../../kit/dom';
import { isAbort } from '../../kit/job';
import { CSS, runMedia, progressEta, errorText, detectCaps, NO_WEBCODECS, fileLines, sizeTotal } from '../convert-video/common';
import { EDITOR_CSS, singleVideo, type Loaded } from '../convert-video/editor';
import { centeredAspectRect, clampRect, fitRectToAspect, type Rect } from '../convert-video/logic';
import type { JobResult } from '../convert-video/jobs';

const ASPECTS = [
  { value: 'free', label: 'Free', r: 0 },
  { value: '9:16', label: '9:16', r: 9 / 16 },
  { value: '1:1', label: '1:1', r: 1 },
  { value: '4:5', label: '4:5', r: 4 / 5 },
  { value: '16:9', label: '16:9', r: 16 / 9 },
  { value: '4:3', label: '4:3', r: 4 / 3 },
];

const STYLE = `
.vt .crop-stage{position:relative;margin:0 auto;overflow:hidden;border-radius:8px;background:#000;touch-action:none}
.vt .crop-stage video{display:block;width:100%;height:auto}
.vt .crop-box{position:absolute;border:2px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.55);cursor:move;outline:none}
.vt .crop-box:focus-visible{border-color:var(--amber)}
.vt .crop-box::before,.vt .crop-box::after{content:'';position:absolute;inset:33.33% 0;border-top:1px solid rgba(255,255,255,.45);border-bottom:1px solid rgba(255,255,255,.45);pointer-events:none}
.vt .crop-box::after{inset:0 33.33%;border:0;border-left:1px solid rgba(255,255,255,.45);border-right:1px solid rgba(255,255,255,.45)}
.vt .crop-h{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;z-index:1}
.vt .crop-h::after{content:'';position:absolute;left:15px;top:15px;width:14px;height:14px;background:#fff;border:2px solid #1B1A17;border-radius:3px}
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let loaded: Loaded | null = null;
  let rect: Rect = { left: 0, top: 0, width: 16, height: 16 };
  let aspect = 'free';
  let ok = true;
  const W = () => loaded?.info.width || 1;
  const H = () => loaded?.info.height || 1;
  const stage = h('div', { class: 'crop-stage' });
  const box = h('div', { class: 'crop-box', tabindex: '0', role: 'group', 'aria-label': 'Crop area. Arrow keys move it, Shift and arrow keys resize it.', 'data-crop-box': '' });
  const handles = (['nw', 'ne', 'sw', 'se'] as const).map((c) => {
    const el = h('span', { class: 'crop-h', 'aria-hidden': 'true', dataset: { c } });
    el.style.left = c.includes('w') ? '0%' : '100%';
    el.style.top = c.includes('n') ? '0%' : '100%';
    box.append(el);
    return el;
  });
  const nums = { left: num('X'), top: num('Y'), width: num('Width'), height: num('Height') };
  const readout = h('p', { class: 'vt-muted', 'aria-live': 'polite', 'data-crop-size': '' });
  const editor = h('div', { class: 'stack', hidden: true });
  const prog = progressEta();
  let ctrl: AbortController | null = null;
  const go = button('Crop', () => run(), '', { disabled: true });
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });

  function num(label: string) {
    const i = input({ type: 'number', min: '0', step: '2', inputmode: 'numeric', class: 'input vt-num' }) as HTMLInputElement;
    i.addEventListener('change', () => {
      const r = { ...rect, left: Number(nums.left.value), top: Number(nums.top.value), width: Number(nums.width.value), height: Number(nums.height.value) };
      const ratio = ASPECTS.find((a) => a.value === aspect)!.r;
      if (ratio && (i === nums.width || i === nums.height)) {
        if (i === nums.width) r.height = r.width / ratio; else r.width = r.height * ratio;
      }
      setRect(r);
    });
    (i as HTMLInputElement & { label: string }).label = label;
    return i;
  }

  function setRect(r: Rect) {
    rect = clampRect(r, W(), H());
    paint();
  }
  function paint() {
    box.style.left = `${(rect.left / W()) * 100}%`;
    box.style.top = `${(rect.top / H()) * 100}%`;
    box.style.width = `${(rect.width / W()) * 100}%`;
    box.style.height = `${(rect.height / H()) * 100}%`;
    nums.left.value = String(rect.left); nums.top.value = String(rect.top);
    nums.width.value = String(rect.width); nums.height.value = String(rect.height);
    nums.left.max = String(W()); nums.top.max = String(H()); nums.width.max = String(W()); nums.height.max = String(H());
    readout.textContent = `Output: ${rect.width}x${rect.height} pixels, from ${W()}x${H()}.`;
  }

  // Pointer: drag the box to move it, drag a corner to resize it.
  box.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    box.focus();
    box.setPointerCapture(e.pointerId);
    const corner = (e.target as HTMLElement).dataset.c;
    const sr = stage.getBoundingClientRect();
    const toVid = (cx: number, cy: number) => ({ x: ((cx - sr.left) / sr.width) * W(), y: ((cy - sr.top) / sr.height) * H() });
    const start = toVid(e.clientX, e.clientY);
    const r0 = { ...rect };
    const ratio = ASPECTS.find((a) => a.value === aspect)!.r;
    const move = (ev: PointerEvent) => {
      const p = toVid(ev.clientX, ev.clientY);
      if (!corner) { setRect({ ...r0, left: r0.left + p.x - start.x, top: r0.top + p.y - start.y }); return; }
      const ax = corner.includes('w') ? r0.left + r0.width : r0.left;
      const ay = corner.includes('n') ? r0.top + r0.height : r0.top;
      let w = Math.abs(p.x - ax);
      let hh = Math.abs(p.y - ay);
      if (ratio) { if (w / hh > ratio) w = hh * ratio; else hh = w / ratio; }
      w = Math.min(w, corner.includes('w') ? ax : W() - ax);
      hh = Math.min(hh, corner.includes('n') ? ay : H() - ay);
      if (ratio) { if (w / hh > ratio) w = hh * ratio; else hh = w / ratio; }
      setRect({ left: corner.includes('w') ? ax - w : ax, top: corner.includes('n') ? ay - hh : ay, width: w, height: hh });
    };
    const up = () => { box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', up); box.removeEventListener('pointercancel', up); };
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
  });
  box.addEventListener('keydown', (e) => {
    const step = Math.max(2, Math.round(Math.min(W(), H()) / 100) * 2);
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key as 'ArrowLeft'];
    if (!d) return;
    e.preventDefault();
    const ratio = ASPECTS.find((a) => a.value === aspect)!.r;
    if (e.shiftKey) {
      let w = rect.width + d[0] * step;
      let hh = rect.height + d[1] * step;
      if (ratio) { if (d[0]) hh = w / ratio; else w = hh * ratio; }
      setRect({ ...rect, width: w, height: hh });
    } else setRect({ ...rect, left: rect.left + d[0] * step, top: rect.top + d[1] * step });
  });

  const sv = singleVideo(ctx, {
    label: 'Drop a video to crop',
    onLoad: (l) => {
      loaded = l;
      stage.replaceChildren(sv.video, box);
      stage.style.width = `min(100%, ${Math.round(440 * (l.info.width / l.info.height))}px)`;
      sv.video.controls = false;
      sv.video.loop = true;
      sv.wrap.hidden = true;
      rect = aspect === 'free' ? { left: 0, top: 0, width: W(), height: H() } : centeredAspectRect(W(), H(), ASPECTS.find((a) => a.value === aspect)!.r);
      setRect(rect);
      editor.hidden = false;
      go.disabled = !ok;
    },
    onClear: () => { editor.hidden = true; go.disabled = true; },
  });

  async function run() {
    if (!loaded) return;
    ctx.reset(); ctx.error(null);
    ctrl = new AbortController(); cancel.hidden = false; go.disabled = true;
    prog.start('Preparing');
    const t0 = performance.now();
    try {
      const file = loaded.file;
      const r = await runMedia<JobResult>({ kind: 'convert', file, out: 'same', suffix: `-${rect.width}x${rect.height}`, video: { crop: rect, quality: 'high' }, audio: {} },
        { signal: ctrl.signal, onProgress: (p, lab) => prog.set(p, lab || 'Cropping') });
      const o = r.files[0];
      const out = new File([o.blob], o.name, { type: o.mime });
      ctx.emitResult({ files: [out], summary: `${o.name}: cropped to ${r.info?.width}x${r.info?.height}.` });
      ctx.statement({ title: 'Crop statement', lines: fileLines(file, r, performance.now() - t0), total: sizeTotal(file.size, out.size), note: aspect === 'free' ? undefined : `Aspect ${aspect}.` });
    } catch (e) {
      if (!isAbort(e)) ctx.error(errorText(e));
    } finally { prog.hide(); cancel.hidden = true; go.disabled = !loaded || !ok; ctrl = null; }
  }

  editor.append(
    field('Aspect', segmented('Aspect', ASPECTS.map(({ value, label }) => ({ value, label })), aspect, (v) => {
      aspect = v;
      const ratio = ASPECTS.find((a) => a.value === v)!.r;
      if (ratio) setRect(fitRectToAspect(rect, ratio, W(), H()));
    })),
    stage,
    h('div', { class: 'row' }, button('Play', (e) => { sv.video.paused ? sv.video.play() : sv.video.pause(); (e.currentTarget as HTMLButtonElement).textContent = sv.video.paused ? 'Play' : 'Pause'; }, 'ghost', { class: 'btn--sm' }),
      button('Centre the box', () => setRect({ ...rect, left: (W() - rect.width) / 2, top: (H() - rect.height) / 2 }), 'ghost', { class: 'btn--sm' })),
    h('div', { class: 'row' }, ...Object.values(nums).map((i) => field((i as HTMLInputElement & { label: string }).label, i))),
    readout);
  root.classList.add('vt');
  root.append(h('style', null, CSS + EDITOR_CSS + STYLE), sv.drop, sv.status, sv.notice, editor, h('div', { class: 'row' }, go, cancel), prog.el);
  detectCaps().then((c) => { if (!c.webcodecs) { ok = false; go.disabled = true; ctx.error(NO_WEBCODECS); } });
}
