import type { ToolContext } from '../../kit/types';
import { h, field, input, button, copyButton } from '../../kit/dom';
import { ratioOf, parseRatio, fit } from './logic';

const css = `
.im-ar { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px; align-items: start; }
.im-ar__two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.im-ar__big { font: 700 clamp(30px, 5vw, 46px)/1.1 var(--display); letter-spacing: -0.02em; color: var(--accent-ink); }
.im-ar__presets { display: flex; flex-wrap: wrap; gap: 6px; }
.im-ar__shape { display: grid; place-items: center; height: 150px; }
.im-ar__shape i { display: block; border: 2px solid var(--accent); border-radius: 8px; background: var(--accent-soft); max-width: 100%; }
@media (max-width: 800px) { .im-ar { grid-template-columns: minmax(0, 1fr); } }
`;
const PRESETS = ['16:9', '9:16', '4:3', '1:1', '4:5', '3:2', '21:9', '2.39'];

export function mount(root: HTMLElement, ctx: ToolContext) {
  const num = (v: string, attr: string) => input({ type: 'number', min: '1', value: v, inputmode: 'decimal', [attr]: '' });
  const w = num('1920', 'data-ar-w'), hh = num('1080', 'data-ar-h');
  const ratioText = h('p', { class: 'im-ar__big', 'data-ar-ratio': '' });
  const ratioNote = h('p', { class: 'muted' });
  const shape = h('i');
  const r = input({ type: 'text', value: '16:9', autocomplete: 'off', 'data-ar-r': '' });
  const side = num('1280', 'data-ar-side');
  const which = h('select', { 'aria-label': 'The side you know' }, h('option', { value: 'width' }, 'Width'), h('option', { value: 'height' }, 'Height')) as HTMLSelectElement;
  const even = h('input', { type: 'checkbox' }) as HTMLInputElement;
  const outText = h('p', { class: 'im-ar__big', 'aria-live': 'polite', 'data-ar-out': '' });
  let size = '';
  function a() {
    const res = ratioOf(Number(w.value), Number(hh.value));
    if (!res) { ratioText.textContent = ''; ratioNote.textContent = 'Type a width and a height above 0.'; return; }
    ratioText.textContent = `${res.w}:${res.h}`;
    ratioNote.textContent = `${res.decimal} to 1${res.name ? ` · ${res.name}` : ''}`;
    const box = 140, k = Math.min(box / Number(w.value), box / Number(hh.value)) * 1.6;
    shape.style.width = `${Math.max(8, Number(w.value) * k)}px`; shape.style.height = `${Math.max(8, Math.min(140, Number(hh.value) * k))}px`;
  }
  function b() {
    const ratio = parseRatio(r.value);
    if (!ratio) { size = ''; outText.textContent = ''; ctx.error('Type a ratio such as 16:9, 4x5 or 2.39.'); return; }
    const res = fit(ratio, which.value === 'width' ? { width: Number(side.value) } : { height: Number(side.value) }, even.checked);
    if (!res) { size = ''; outText.textContent = ''; ctx.error('Type the side you know as a number above 0.'); return; }
    ctx.error(null); size = `${res.width} x ${res.height}`; outText.textContent = `${res.width} × ${res.height}`;
  }
  [w, hh].forEach((i) => i.addEventListener('input', a));
  [r, side].forEach((i) => i.addEventListener('input', b)); which.addEventListener('change', b); even.addEventListener('change', b);
  root.append(h('style', null, css), h('div', { class: 'im-ar' },
    h('section', { class: 'panel stack', 'aria-label': 'Find the ratio of a size' }, h('h2', { style: 'font-size:17px' }, 'What ratio is this size?'),
      h('div', { class: 'im-ar__two' }, field('Width', w), field('Height', hh)), ratioText, ratioNote, h('div', { class: 'im-ar__shape', 'aria-hidden': 'true' }, shape)),
    h('section', { class: 'panel stack', 'aria-label': 'Find the missing side' }, h('h2', { style: 'font-size:17px' }, 'What size fits this ratio?'),
      field('Ratio', r), h('div', { class: 'im-ar__presets' }, ...PRESETS.map((p) => button(p, () => { r.value = p; b(); }, 'ghost', { class: 'btn--sm' }))),
      h('div', { class: 'im-ar__two' }, field('I know the', which), field('It is (px)', side)),
      h('label', { class: 'row' }, even, 'Round to even numbers (for video)'), outText, h('div', { class: 'row' }, copyButton(() => size, 'Copy size')))));
  a(); b();
}
