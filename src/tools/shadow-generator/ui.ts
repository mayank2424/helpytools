import type { ToolContext } from '../../kit/types';
import { h, button, input, checkbox, copyButton, field, id } from '../../kit/dom';
import { css, saveText } from '../json-formatter/devkit';
import { colorField, COLOR_FIELD_CSS } from '../color-converter/widgets';
import { formats, NOT_A_COLOUR } from '../color-converter/logic';
import { move } from '../gradient-generator/logic';
import { shadowCss, shadowValue, type Layer } from './logic';

const CSS = COLOR_FIELD_CSS + `
.sg-stage { display: grid; place-items: center; min-height: 300px; border-radius: 10px; border: 1px solid var(--rule); padding: 40px 20px; }
.sg-box { width: min(220px, 70%); aspect-ratio: 4 / 3; }
.sg-layers { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.sg-layer { display: flex; flex-direction: column; gap: 10px; padding: 12px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); }
.sg-nums { display: grid; grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); gap: 10px; }
.sg-layer-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; }
`;

const PRESETS: Layer[][] = [
  [{ x: 0, y: 1, blur: 2, spread: 0, color: '#1b1a17', opacity: 12, inset: false }, { x: 0, y: 8, blur: 24, spread: -4, color: '#1b1a17', opacity: 18, inset: false }],
  [{ x: 6, y: 6, blur: 0, spread: 0, color: '#1b1a17', opacity: 100, inset: false }],
  [{ x: 0, y: 2, blur: 6, spread: 0, color: '#000000', opacity: 25, inset: true }],
];

export function mount(root: HTMLElement, ctx: ToolContext) {
  let layers: Layer[] = structuredClone(PRESETS[0]);
  let preset = 0;
  const box = h('div', { class: 'sg-box', role: 'img' });
  const stage = h('div', { class: 'sg-stage' }, box);
  const out = h('pre', { class: 'dv-pre', role: 'region', 'aria-label': 'Box shadow CSS', tabindex: '0' });
  const list = h('ol', { class: 'sg-layers', 'aria-label': 'Shadow layers' });
  const onBad = (raw: string) => { if (raw.trim()) ctx.error(NOT_A_COLOUR(raw.trim())); };
  const boxColor = colorField('Box colour', '#fbf9f4', () => update(), onBad);
  const bgColor = colorField('Background colour', '#e7e1d3', () => update(), onBad);
  const radiusNum = input({ type: 'number', min: '0', max: '200', value: '12', inputmode: 'numeric' });
  radiusNum.addEventListener('input', () => update());

  function numField(label: string, l: Layer, key: 'x' | 'y' | 'blur' | 'spread' | 'opacity', min: number, max: number) {
    const inp = input({ type: 'number', min: String(min), max: String(max), step: '1', value: String(l[key]), inputmode: 'decimal' });
    inp.addEventListener('input', () => { l[key] = inp.value === '' ? NaN : Number(inp.value); update(); });
    return field(label, inp);
  }

  function paintLayers() {
    list.replaceChildren(...layers.map((l, i) => {
      const n = i + 1;
      const cf = colorField(`Layer ${n} colour`, l.color, () => { l.color = cf.text.value; update(); }, (raw) => { l.color = raw; update(); });
      const inset = checkbox('Inset', l.inset, (v) => { l.inset = v; update(); });
      const act = (label: string, aria: string, fn: () => void, disabled = false) => button(label, fn, 'ghost', { class: 'btn--sm', 'aria-label': aria, disabled });
      return h('li', { class: 'sg-layer' },
        h('div', { class: 'sg-layer-head' }, h('span', { class: 'label' }, `Layer ${n}`), h('div', { class: 'dv-actions' },
          act('Up', `Move layer ${n} up`, () => { layers = move(layers, i, -1); paintLayers(); update(); }, i === 0),
          act('Down', `Move layer ${n} down`, () => { layers = move(layers, i, 1); paintLayers(); update(); }, i === layers.length - 1),
          act('Remove', `Remove layer ${n}`, () => { layers.splice(i, 1); paintLayers(); update(); }))),
        h('div', { class: 'sg-nums' },
          numField(`X`, l, 'x', -200, 200), numField(`Y`, l, 'y', -200, 200), numField(`Blur`, l, 'blur', 0, 300),
          numField(`Spread`, l, 'spread', -200, 200), numField(`Opacity %`, l, 'opacity', 0, 100)),
        h('div', { class: 'grid-2', style: 'align-items:end' }, cf.el, inset));
    }));
  }

  function update() {
    try {
      const v = shadowValue(layers);
      if (!boxColor.valid() || !bgColor.valid()) return;
      const r = Number(radiusNum.value);
      if (!Number.isFinite(r) || r < 0) throw new Error('Corner radius must be 0 or more.');
      ctx.error(null);
      box.style.boxShadow = v;
      box.style.borderRadius = `${r}px`;
      box.style.background = formats(boxColor.value()).rgb;
      stage.style.background = formats(bgColor.value()).rgb;
      box.setAttribute('aria-label', `Box with shadow: ${v}`);
      out.textContent = shadowCss(layers);
    } catch (e) {
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }

  const copy = copyButton(() => out.textContent || '', 'Copy CSS');
  copy.classList.remove('btn--sm');
  radiusNum.id = id('sg-r');
  root.append(
    css('shadow-generator', CSS),
    h('div', { class: 'split' },
      h('div', { class: 'stack' }, stage,
        h('div', { class: 'grid-3' }, boxColor.el, bgColor.el, h('div', { class: 'field' }, h('label', { for: radiusNum.id }, 'Corner radius px'), radiusNum)),
        h('div', { class: 'dv-head' }, h('span', { class: 'label' }, 'CSS'), h('div', { class: 'dv-actions' }, copy,
          button('Download', () => saveText(`.shadow {\n  ${out.textContent!.replace(/\n/g, '\n  ')}\n}\n`, 'shadow.css', 'text/css'), 'ghost', { class: 'btn--sm' }))),
        out),
      h('div', { class: 'stack' },
        h('div', { class: 'dv-head' }, h('span', { class: 'label' }, 'Layers'), h('div', { class: 'dv-actions' },
          button('Try an example', () => { preset = (preset + 1) % PRESETS.length; layers = structuredClone(PRESETS[preset]); paintLayers(); update(); }, 'ghost', { class: 'btn--sm' }),
          button('Add layer', () => { layers.push({ x: 0, y: 4, blur: 12, spread: 0, color: '#1b1a17', opacity: 15, inset: false }); paintLayers(); update(); }, 'ghost', { class: 'btn--sm' }))),
        list)),
  );
  paintLayers();
  update();
}
