import type { ToolContext } from '../../kit/types';
import { h, field, button, textarea, announce, debounce } from '../../kit/dom';
import { randomInt, parseItems } from '../random-picker/logic';
import { segmentAt, targetRotation, easeOut, fitLabel, mod } from './logic';

const KEY = 'helpytools:everyday:spin-the-wheel';
const EXAMPLE = ['Pizza', 'Sushi', 'Tacos', 'Curry', 'Burgers', 'Salad'].join('\n');
const MAX = 100;
const DURATION = 4600;

const css = `
.ev-wh__stage { position: relative; width: min(100%, 460px); margin: 0 auto; }
.ev-wh__canvas { width: 100%; height: auto; aspect-ratio: 1; display: block; }
.ev-wh__result { min-height: 64px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; text-align: center; }
.ev-wh__win { font: 700 clamp(28px, 6vw, 44px)/1.1 var(--mono); letter-spacing: -0.02em; color: var(--amber); overflow-wrap: anywhere; max-width: 100%; }
.ev-wh__controls { justify-content: center; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let text = EXAMPLE;
  try { const v = localStorage.getItem(KEY); if (v !== null && v.trim()) text = v; } catch { /* ignore */ }

  let entries = parseItems(text).slice(0, MAX);
  let rotation = 0;
  let spinning = false;
  let raf = 0;
  let lastWinner = -1;

  const list = textarea({ rows: 9, style: 'min-height:220px;font-family:var(--sans);font-size:16px' });
  list.value = text;
  const count = h('p', { class: 'muted mono', style: 'font-size:13px' });
  const canvas = h('canvas', { class: 'ev-wh__canvas', role: 'img', width: 460, height: 460 }) as HTMLCanvasElement;
  const stage = h('div', { class: 'ev-wh__stage' }, canvas);
  const winEl = h('p', { class: 'ev-wh__win', 'data-wheel-result': '' });
  const result = h('div', { class: 'ev-wh__result', 'aria-live': 'polite' }, h('p', { class: 'muted' }, 'Press Spin to choose.'));
  const spinBtn = button('Spin', () => spin(), '');
  const removeBtn = button('Remove result from wheel', () => removeWinner(), 'ghost', { hidden: true });
  const exampleBtn = button('Use example', () => { list.value = EXAMPLE; onEdit(); }, 'ghost', { class: 'btn--sm' });

  const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function colors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n: string, fb: string) => cs.getPropertyValue(n).trim() || fb;
    return {
      fills: [v('--amber-soft', '#F6E3C6'), v('--card', '#FBF9F4'), v('--paper-2', '#EBE5D8'), v('--ok-soft', '#DCEBD9')],
      ink: v('--ink', '#1B1A17'), rule: v('--rule-strong', '#B9B09D'), card: v('--card', '#FBF9F4'), amber: v('--amber', '#B45F06'),
      sans: v('--sans', 'sans-serif'),
    };
  }

  function draw() {
    const size = Math.round(Math.max(200, stage.clientWidth || 460) * Math.min(2, window.devicePixelRatio || 1));
    if (canvas.width !== size) { canvas.width = size; canvas.height = size; }
    const c = canvas.getContext('2d');
    if (!c) return;
    const k = colors();
    const W = size, cx = W / 2, cy = W / 2 + W * 0.02, R = W * 0.44;
    c.clearRect(0, 0, W, W);
    const n = entries.length;
    c.save();
    c.translate(cx, cy);
    c.rotate(rotation);
    if (n === 0) {
      c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fillStyle = k.fills[2]; c.fill();
    }
    const seg = (Math.PI * 2) / Math.max(1, n);
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + i * seg, a1 = a0 + seg;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, a0, a1); c.closePath();
      let fi = i % k.fills.length;
      if (i === n - 1 && n > 1 && fi === 0) fi = 2;
      c.fillStyle = k.fills[fi]; c.fill();
      c.lineWidth = Math.max(1, W / 460); c.strokeStyle = k.rule; c.stroke();
      // Label along the radius, right-aligned near the rim.
      // Labels on the left half are turned the other way so they never read upside down.
      c.save();
      const mid = a0 + seg / 2;
      const flip = Math.cos(mid + rotation) < 0;
      c.rotate(flip ? mid + Math.PI : mid);
      const fs = Math.max(10, Math.min(W * 0.05, (W * 0.9) / Math.max(6, n)));
      c.font = `600 ${fs}px ${k.sans}`;
      c.fillStyle = k.ink; c.textAlign = flip ? 'left' : 'right'; c.textBaseline = 'middle';
      const maxChars = Math.max(3, Math.floor((R * 0.78) / (fs * 0.55)));
      c.fillText(fitLabel(entries[i], maxChars), flip ? -(R - W * 0.03) : R - W * 0.03, 0);
      c.restore();
    }
    c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.lineWidth = W * 0.008; c.strokeStyle = k.ink; c.stroke();
    c.restore();
    // Hub
    c.beginPath(); c.arc(cx, cy, W * 0.05, 0, Math.PI * 2); c.fillStyle = k.card; c.fill(); c.lineWidth = W * 0.008; c.strokeStyle = k.ink; c.stroke();
    // Pointer at the top
    const pw = W * 0.045, top = cy - R - W * 0.035;
    c.beginPath(); c.moveTo(cx - pw, top); c.lineTo(cx + pw, top); c.lineTo(cx, top + W * 0.075); c.closePath();
    c.fillStyle = k.amber; c.fill(); c.lineWidth = W * 0.006; c.strokeStyle = k.ink; c.stroke();
    canvas.setAttribute('aria-label', n
      ? `Wheel with ${n} ${n === 1 ? 'entry' : 'entries'}: ${entries.slice(0, 30).join(', ')}${n > 30 ? ', and more' : ''}. The pointer is at the top.`
      : 'Empty wheel. Add entries to the list.');
  }

  function paintCount() {
    const all = parseItems(list.value);
    count.textContent = all.length > MAX ? `${all.length} entries, only the first ${MAX} are used` : `${all.length} ${all.length === 1 ? 'entry' : 'entries'}`;
  }

  function onEditNow() {
    if (spinning) return;
    entries = parseItems(list.value).slice(0, MAX);
    lastWinner = -1; removeBtn.hidden = true;
    try { localStorage.setItem(KEY, list.value); } catch { /* ignore */ }
    paintCount(); draw();
  }
  const onEdit = debounce(onEditNow, 150);
  list.addEventListener('input', onEdit);

  function showResult(i: number) {
    const name = entries[i];
    lastWinner = i;
    winEl.textContent = name;
    result.replaceChildren(h('p', { class: 'label' }, 'Result'), winEl);
    removeBtn.hidden = entries.length <= 2;
    removeBtn.textContent = `Remove ${fitLabel(name, 24)} from wheel`;
    announce(`The wheel stopped on ${name}.`);
  }

  function spin() {
    if (spinning) return;
    onEditNow();
    if (entries.length < 2) { ctx.error('Add at least two entries, one per line, to spin the wheel.'); return; }
    ctx.error(null);
    const n = entries.length;
    const winner = randomInt(n);
    const offset = 0.15 + randomInt(701) / 1000;
    const turns = 5 + randomInt(3);
    const from = mod(rotation, Math.PI * 2);
    const to = targetRotation(from, winner, n, turns, offset);
    if (reduced()) {
      rotation = mod(to, Math.PI * 2);
      draw();
      showResult(segmentAt(rotation, n));
      return;
    }
    spinning = true; spinBtn.disabled = true; list.disabled = true;
    result.replaceChildren(h('p', { class: 'muted' }, 'Spinning'));
    const t0 = performance.now();
    const step = () => {
      const t = (performance.now() - t0) / DURATION;
      rotation = from + (to - from) * easeOut(t);
      draw();
      if (t < 1) { raf = requestAnimationFrame(step); return; }
      rotation = mod(to, Math.PI * 2);
      spinning = false; spinBtn.disabled = false; list.disabled = false;
      draw();
      showResult(segmentAt(rotation, n));
    };
    raf = requestAnimationFrame(step);
  }

  function removeWinner() {
    if (lastWinner < 0 || spinning) return;
    const lines = list.value.split(/\r?\n/);
    let seen = -1;
    const idx = lines.findIndex((l) => (l.trim() ? ++seen === lastWinner : false));
    if (idx >= 0) lines.splice(idx, 1);
    list.value = lines.join('\n');
    onEditNow();
    result.replaceChildren(h('p', { class: 'muted' }, 'Removed. Press Spin to choose again.'));
    announce('Removed from the wheel.');
  }

  // Redraw on theme change and resize, so the wheel always uses the page colours.
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
  const redraw = () => draw();
  mq?.addEventListener?.('change', redraw);
  const mo = new MutationObserver(redraw);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (!spinning) draw(); }) : null;
  ro?.observe(stage);

  root.append(
    h('style', null, css),
    h('div', { class: 'split' },
      h('div', { class: 'stack' },
        stage,
        h('div', { class: 'row ev-wh__controls' }, spinBtn, removeBtn),
        result,
      ),
      h('div', { class: 'panel stack' },
        field('Entries, one per line', list),
        h('div', { class: 'row', style: 'justify-content:space-between' }, count, exampleBtn),
      ),
    ),
  );
  paintCount();
  draw();
  if (document.fonts?.ready) document.fonts.ready.then(() => { if (!spinning) draw(); }).catch(() => undefined);

  return () => { cancelAnimationFrame(raf); mq?.removeEventListener?.('change', redraw); mo.disconnect(); ro?.disconnect(); };
}
