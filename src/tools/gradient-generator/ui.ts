import type { ToolContext } from '../../kit/types';
import { h, button, input, select, segmented, field, range, copyButton, id } from '../../kit/dom';
import { css, saveText } from '../json-formatter/devkit';
import { colorField, COLOR_FIELD_CSS } from '../color-converter/widgets';
import { gradientCss, gradientValue, move, addStop, POSITIONS, type GradientState } from './logic';

const CSS = COLOR_FIELD_CSS + `
.gg-preview { min-height: 240px; border-radius: 10px; border: 1px solid var(--rule); }
.gg-stops { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.gg-stop { display: grid; grid-template-columns: minmax(0, 1fr) 110px auto; gap: 10px; align-items: end; padding: 12px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); }
.gg-stop .dv-actions { padding-bottom: 4px; }
@media (max-width: 560px) { .gg-stop { grid-template-columns: minmax(0, 1fr) 96px; } .gg-stop .dv-actions { grid-column: 1 / -1; } }
.gg-angle { display: flex; gap: 10px; align-items: center; }
.gg-angle .input { width: 96px; flex: none; }
`;

const PRESETS: GradientState[] = [
  { type: 'linear', angle: 135, shape: 'circle', at: 'center', stops: [{ color: '#ff7a18', pos: 0 }, { color: '#af002d', pos: 55 }, { color: '#319197', pos: 100 }] },
  { type: 'radial', angle: 0, shape: 'circle', at: 'top left', stops: [{ color: '#f6e3c6', pos: 0 }, { color: '#b45f06', pos: 60 }, { color: '#1b1a17', pos: 100 }] },
  { type: 'linear', angle: 90, shape: 'circle', at: 'center', stops: [{ color: '#2f6b3a', pos: 0 }, { color: '#dcebd9', pos: 100 }] },
];

export function mount(root: HTMLElement, ctx: ToolContext) {
  let st: GradientState = structuredClone(PRESETS[0]);
  let preset = 0;
  const preview = h('div', { class: 'gg-preview', role: 'img' });
  const out = h('pre', { class: 'dv-pre', id: id('gg-css'), role: 'region', 'aria-label': 'Gradient CSS', tabindex: '0' });

  const typeSeg = segmented('Gradient type', [{ value: 'linear', label: 'Linear' }, { value: 'radial', label: 'Radial' }], st.type, (v) => { st.type = v as GradientState['type']; paintControls(); update(); });
  const angleNum = input({ type: 'number', min: '0', max: '360', step: '1', inputmode: 'numeric' });
  const angleRange = range(0, 360, 1, st.angle, (v) => { st.angle = v; angleNum.value = String(v); update(); });
  angleRange.setAttribute('aria-label', 'Angle slider');
  angleNum.addEventListener('input', () => { st.angle = angleNum.value === '' ? NaN : Number(angleNum.value); if (Number.isFinite(st.angle)) angleRange.value = String(st.angle); update(); });
  angleNum.id = id('gg-angle');
  const angleField = h('div', { class: 'field' }, h('label', { for: angleNum.id }, 'Angle (degrees)'), h('div', { class: 'gg-angle' }, angleNum, angleRange));
  const shapeSel = select([{ value: 'circle', label: 'Circle' }, { value: 'ellipse', label: 'Ellipse' }], st.shape, (v) => { st.shape = v as GradientState['shape']; update(); });
  const atSel = select(POSITIONS, st.at, (v) => { st.at = v; update(); });
  const shapeField = field('Shape', shapeSel);
  const atField = field('Centre', atSel);
  const list = h('ol', { class: 'gg-stops', 'aria-label': 'Colour stops' });

  function paintControls() {
    angleNum.value = String(st.angle); angleRange.value = String(st.angle);
    angleField.hidden = st.type !== 'linear';
    shapeField.hidden = atField.hidden = st.type !== 'radial';
    shapeSel.value = st.shape; atSel.value = st.at;
    typeSeg.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String((i === 0 ? 'linear' : 'radial') === st.type)));
    list.replaceChildren(...st.stops.map((s, i) => {
      const n = i + 1;
      const cf = colorField('Colour', s.color, () => { s.color = cf.text.value; update(); }, (raw) => { s.color = raw; update(); });
      const pos = input({ type: 'number', min: '0', max: '100', step: '1', value: String(s.pos), inputmode: 'decimal' });
      pos.addEventListener('input', () => { s.pos = pos.value === '' ? NaN : Number(pos.value); update(); });
      const act = (label: string, aria: string, fn: () => void, disabled = false) => button(label, fn, 'ghost', { class: 'btn--sm', 'aria-label': aria, disabled });
      return h('li', null, h('div', { class: 'gg-stop', role: 'group', 'aria-label': `Stop ${n}` }, cf.el, field('Position %', pos),
        h('div', { class: 'dv-actions' },
          act('Up', `Move stop ${n} up`, () => { st.stops = move(st.stops, i, -1); paintControls(); update(); }, i === 0),
          act('Down', `Move stop ${n} down`, () => { st.stops = move(st.stops, i, 1); paintControls(); update(); }, i === st.stops.length - 1),
          act('Remove', `Remove stop ${n}`, () => { st.stops.splice(i, 1); paintControls(); update(); }, st.stops.length <= 2))));
    }));
  }

  function update() {
    try {
      const v = gradientValue(st);
      ctx.error(null);
      preview.style.background = v;
      preview.setAttribute('aria-label', `Preview of ${v}`);
      out.textContent = gradientCss(st);
    } catch (e) {
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }

  const copy = copyButton(() => out.textContent || '', 'Copy CSS');
  copy.classList.remove('btn--sm');
  root.append(
    css('gradient-generator', CSS),
    h('div', { class: 'split' },
      h('div', { class: 'stack' }, preview,
        h('div', { class: 'stack', style: 'gap:6px' },
          h('div', { class: 'dv-head' }, h('span', { class: 'label' }, 'CSS'), h('div', { class: 'dv-actions' }, copy,
            button('Download', () => saveText(`.gradient {\n  ${out.textContent}\n}\n`, 'gradient.css', 'text/css'), 'ghost', { class: 'btn--sm' }))),
          out)),
      h('div', { class: 'stack' },
        h('div', { class: 'toolbar' },
          h('div', { class: 'field' }, h('span', { class: 'label' }, 'Type'), typeSeg),
          button('Try an example', () => { preset = (preset + 1) % PRESETS.length; st = structuredClone(PRESETS[preset]); ctx.error(null); paintControls(); update(); }, 'ghost', { class: 'btn--sm' })),
        angleField, h('div', { class: 'grid-2' }, shapeField, atField),
        h('div', { class: 'dv-head' }, h('span', { class: 'label' }, 'Colour stops'),
          button('Add stop', () => { st.stops = addStop(st.stops); paintControls(); update(); }, 'ghost', { class: 'btn--sm' })),
        list)),
  );
  paintControls();
  update();
}
