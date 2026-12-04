/**
 * Waveform with a draggable, keyboard-accessible selection, zoom and a playhead.
 * Shared by trim-audio and ringtone-maker. Draws from precomputed peaks, so a one-hour file stays fast.
 */
import { h, button, range } from '../../kit/dom';
import { peaksForView, type Peaks } from '../convert-audio/peaks';
import { formatTime } from '../convert-audio/logic';

export interface Selection { start: number; end: number }

export interface WaveformOptions {
  peaks: Peaks;
  selection: Selection;
  /** Longest allowed selection in seconds. */
  maxLength?: number;
  minLength?: number;
  label: string;
  onChange(sel: Selection): void;
  onSeek?(t: number): void;
}

const CSS = `
.awv { display: flex; flex-direction: column; gap: 10px; }
.awv__stage { position: relative; height: 160px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); overflow: hidden; touch-action: pan-y; cursor: crosshair; user-select: none; -webkit-user-select: none; }
.awv__stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; }
.awv__handle { position: absolute; top: 0; bottom: 0; width: 44px; margin-left: -22px; cursor: ew-resize; touch-action: none; display: flex; justify-content: center; outline: none; z-index: 2; }
.awv__handle::before { content: ''; width: 2px; height: 100%; background: var(--amber); }
.awv__handle::after { content: ''; position: absolute; top: 50%; width: 14px; height: 34px; margin-top: -17px; border-radius: 4px; background: var(--card); border: 2px solid var(--amber); box-sizing: border-box; }
.awv__handle:focus-visible::after { box-shadow: 0 0 0 3px var(--amber-soft); border-color: var(--ink); }
.awv__handle[hidden] { display: none; }
.awv__bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.awv__bar input[type='range'] { flex: 1 1 160px; min-width: 120px; }
.awv__zoom { font: 400 13px/1 var(--mono); color: var(--muted); min-width: 4ch; }
@media (max-width: 560px) { .awv__stage { height: 128px; } }
`;

export function waveformView(opts: WaveformOptions) {
  const { peaks } = opts;
  const dur = Math.max(peaks.duration, 0.001);
  let sel = { ...opts.selection };
  let v0 = 0; let v1 = dur;
  let playhead: number | null = null;
  const canvas = h('canvas', { role: 'img', 'aria-label': `${opts.label}: waveform, ${formatTime(dur)} long` });
  const mkHandle = (which: 'start' | 'end') => h('div', {
    class: 'awv__handle', role: 'slider', tabindex: '0', 'aria-label': which === 'start' ? 'Selection start' : 'Selection end',
    'aria-valuemin': '0', 'aria-valuemax': dur.toFixed(3), dataset: { handle: which },
  });
  const hs = mkHandle('start');
  const he = mkHandle('end');
  const stage = h('div', { class: 'awv__stage' }, canvas, hs, he);
  const zoomLabel = h('span', { class: 'awv__zoom', 'aria-live': 'polite' }, '1x');
  const scroll = range(0, 1000, 1, 0, (v) => { const span = v1 - v0; v0 = ((dur - span) * v) / 1000; v1 = v0 + span; draw(); });
  scroll.setAttribute('aria-label', 'Scroll the waveform');
  const zoomBy = (f: number) => {
    const span = Math.min(dur, Math.max(Math.min(dur, 0.05), (v1 - v0) / f));
    const centre = sel.end > v0 && sel.start < v1 ? (Math.max(sel.start, v0) + Math.min(sel.end, v1)) / 2 : (v0 + v1) / 2;
    v0 = Math.max(0, Math.min(dur - span, centre - span / 2)); v1 = v0 + span; draw();
  };
  const bar = h('div', { class: 'awv__bar' },
    button('Zoom in', () => zoomBy(2), 'ghost', { class: 'btn--sm' }),
    button('Zoom out', () => zoomBy(0.5), 'ghost', { class: 'btn--sm' }),
    button('Fit', () => { v0 = 0; v1 = dur; draw(); }, 'ghost', { class: 'btn--sm' }),
    button('Zoom to selection', () => { const pad = (sel.end - sel.start) * 0.1; v0 = Math.max(0, sel.start - pad); v1 = Math.min(dur, sel.end + pad); if (v1 - v0 < 0.05) v1 = Math.min(dur, v0 + 0.05); draw(); }, 'ghost', { class: 'btn--sm' }),
    zoomLabel, scroll);
  const el = h('div', { class: 'awv' }, h('style', null, CSS), stage, bar);

  const xOf = (t: number) => ((t - v0) / (v1 - v0)) * stage.clientWidth;
  const tOf = (x: number) => Math.max(0, Math.min(dur, v0 + (x / Math.max(1, stage.clientWidth)) * (v1 - v0)));
  const maxL = opts.maxLength ?? Infinity;
  const minL = opts.minLength ?? 0.01;

  function setSel(next: Selection, moved: 'start' | 'end' | 'both', emit = true) {
    let { start, end } = next;
    start = Math.max(0, Math.min(dur, start)); end = Math.max(0, Math.min(dur, end));
    if (moved === 'start') { start = Math.min(start, end - minL); if (end - start > maxL) start = end - maxL; }
    else if (moved === 'end') { end = Math.max(end, start + minL); if (end - start > maxL) end = start + maxL; }
    else { if (end - start > maxL) end = start + maxL; if (end - start < minL) end = Math.min(dur, start + minL); }
    start = Math.max(0, start); end = Math.min(dur, end);
    sel = { start, end };
    draw();
    if (emit) opts.onChange({ ...sel });
  }

  const colors = () => {
    const cs = getComputedStyle(el);
    const v = (n: string) => cs.getPropertyValue(n).trim() || '#000';
    return { ink: v('--ink'), muted: v('--rule-strong'), amber: v('--amber'), soft: v('--amber-soft'), rule: v('--rule'), text: v('--muted'), card: v('--card') };
  };

  function draw() {
    const w = stage.clientWidth; const ht = stage.clientHeight;
    if (!w || !ht) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(ht * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(ht * dpr); }
    const g = canvas.getContext('2d');
    if (!g) return;
    const c = colors();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, ht);
    const top = 18; const mid = top + (ht - top) / 2; const amp = (ht - top) / 2 - 4;
    // Selection background.
    const sx0 = xOf(sel.start); const sx1 = xOf(sel.end);
    g.fillStyle = c.soft; g.fillRect(sx0, 0, sx1 - sx0, ht);
    // Time ruler.
    const span = v1 - v0;
    const steps = [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
    const step = steps.find((s) => (w / (span / s)) >= 90) || 3600;
    g.font = '11px ' + (getComputedStyle(el).getPropertyValue('--mono') || 'monospace');
    g.fillStyle = c.text; g.strokeStyle = c.rule; g.lineWidth = 1;
    for (let t = Math.ceil(v0 / step) * step; t <= v1; t += step) {
      const x = Math.round(xOf(t)) + 0.5;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 6); g.stroke();
      const lab = step < 1 ? formatTime(t).replace(/0+$/, '').replace(/\.$/, '') : formatTime(t).replace(/\.\d+$/, '');
      g.fillText(lab, x + 3, 11);
    }
    g.beginPath(); g.moveTo(0, mid + 0.5); g.lineTo(w, mid + 0.5); g.stroke();
    // Waveform columns.
    const cols = Math.max(1, Math.floor(w));
    const pk = peaksForView(peaks, v0, v1, cols);
    for (let x = 0; x < cols; x++) {
      const mn = pk[x * 2]; const mx = pk[x * 2 + 1];
      const t = v0 + ((x + 0.5) / cols) * span;
      g.fillStyle = t >= sel.start && t <= sel.end ? c.ink : c.muted;
      const y0 = mid - mx * amp; const y1 = mid - mn * amp;
      g.fillRect(x, y0, 1, Math.max(1, y1 - y0));
    }
    if (playhead !== null && playhead >= v0 && playhead <= v1) { g.fillStyle = c.amber; g.fillRect(Math.round(xOf(playhead)) - 1, 0, 2, ht); }
    // Handles.
    const place = (hd: HTMLElement, t: number) => {
      const x = xOf(t);
      hd.hidden = x < -1 || x > w + 1;
      hd.style.left = `${x}px`;
      hd.setAttribute('aria-valuenow', t.toFixed(3));
      hd.setAttribute('aria-valuetext', formatTime(t));
    };
    place(hs, sel.start); place(he, sel.end);
    const z = dur / span;
    zoomLabel.textContent = `${z < 10 ? z.toFixed(1).replace(/\.0$/, '') : Math.round(z)}x`;
    scroll.disabled = span >= dur - 1e-9;
    scroll.value = String(span >= dur ? 0 : Math.round((v0 / (dur - span)) * 1000));
  }

  // Pointer: drag a handle, or drag on the waveform to draw a new selection. A click without a drag seeks.
  let drag: { mode: 'start' | 'end' | 'new'; anchor: number; x0: number; moved: boolean } | null = null;
  const local = (e: PointerEvent) => e.clientX - stage.getBoundingClientRect().left;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const which = target.dataset?.handle as 'start' | 'end' | undefined;
    const t = tOf(local(e));
    drag = { mode: which || 'new', anchor: t, x0: e.clientX, moved: false };
    stage.setPointerCapture(e.pointerId);
    if (which) target.focus();
    e.preventDefault();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x0) > 3) drag.moved = true;
    if (!drag.moved) return;
    const t = tOf(local(e));
    if (drag.mode === 'start') setSel({ start: t, end: sel.end }, 'start');
    else if (drag.mode === 'end') setSel({ start: sel.start, end: t }, 'end');
    else setSel(t < drag.anchor ? { start: t, end: drag.anchor } : { start: drag.anchor, end: t }, t < drag.anchor ? 'start' : 'end');
  });
  const endDrag = () => { if (drag && !drag.moved && drag.mode === 'new') opts.onSeek?.(drag.anchor); drag = null; };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', () => { drag = null; });

  const onKey = (which: 'start' | 'end') => (e: KeyboardEvent) => {
    const cur = which === 'start' ? sel.start : sel.end;
    const stepK = e.shiftKey ? 1 : e.altKey ? 0.01 : 0.1;
    let t: number | null = null;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') t = cur - stepK;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') t = cur + stepK;
    else if (e.key === 'PageDown') t = cur - 5;
    else if (e.key === 'PageUp') t = cur + 5;
    else if (e.key === 'Home') t = 0;
    else if (e.key === 'End') t = dur;
    if (t === null) return;
    e.preventDefault();
    setSel(which === 'start' ? { start: t, end: sel.end } : { start: sel.start, end: t }, which);
    // Keep the moved handle in view.
    const now = which === 'start' ? sel.start : sel.end;
    if (now < v0 || now > v1) { const span = v1 - v0; v0 = Math.max(0, Math.min(dur - span, now - span / 2)); v1 = v0 + span; draw(); }
  };
  hs.addEventListener('keydown', onKey('start'));
  he.addEventListener('keydown', onKey('end'));

  const ro = new ResizeObserver(() => draw());
  ro.observe(stage);
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', draw);
  const mo = new MutationObserver(draw);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  requestAnimationFrame(draw);

  return {
    el,
    get selection() { return { ...sel }; },
    setSelection(s: Selection) { setSel(s, 'both', false); },
    setPlayhead(t: number | null) { playhead = t; draw(); },
    destroy() { ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', draw); },
  };
}
