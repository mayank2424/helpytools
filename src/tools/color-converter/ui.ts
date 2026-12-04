import type { ToolContext } from '../../kit/types';
import { h, button, input, copyButton, announce, id } from '../../kit/dom';
import { css } from '../json-formatter/devkit';
import { parseColor, formats, toHex6, NOT_A_COLOUR, type Parsed } from './logic';

const CSS = `
.cc-top { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 16px; align-items: stretch; }
@media (max-width: 720px) { .cc-top { grid-template-columns: 1fr; } }
.cc-swatch { min-height: 180px; border-radius: 8px; border: 1px solid var(--rule); }
.cc-swatch > div { width: 100%; height: 100%; min-height: 180px; border-radius: 7px; }
.cc-fields { display: grid; grid-template-columns: 1fr; gap: 12px; }
.cc-line { display: flex; gap: 8px; align-items: center; }
.cc-line .input { flex: 1; min-width: 0; font-family: var(--mono); font-size: 15px; }
.cc-line .input[aria-invalid='true'] { border-color: var(--err); }
.cc-pick { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
`;

type Key = 'hex' | 'rgb' | 'hsl' | 'oklch';
const LABELS: Record<Key, string> = { hex: 'HEX', rgb: 'RGB', hsl: 'HSL', oklch: 'OKLCH' };

export function mount(root: HTMLElement, ctx: ToolContext) {
  let color: Parsed = parseColor('#b45f06')!;
  const swatchFill = h('div');
  const swatch = h('div', { class: 'cc-swatch preview', role: 'img' }, swatchFill);
  const picker = h('input', { type: 'color', id: id('pick') }) as HTMLInputElement;
  const nameOut = h('output', { class: 'dv-mono', 'aria-label': 'CSS colour name' });
  const gamut = h('p', { class: 'notice', hidden: true });

  const inputs = {} as Record<Key, HTMLInputElement>;
  const rows = (Object.keys(LABELS) as Key[]).map((k) => {
    const inp = input({ type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' });
    inp.id = id(`cc-${k}`);
    inputs[k] = inp;
    inp.addEventListener('input', () => {
      const c = parseColor(inp.value);
      if (!c) { inp.setAttribute('aria-invalid', 'true'); if (inp.value.trim()) ctx.error(NOT_A_COLOUR(inp.value.trim())); return; }
      inp.removeAttribute('aria-invalid');
      ctx.error(null);
      color = c;
      paint(k);
    });
    return h('div', { class: 'field' }, h('label', { for: inp.id }, LABELS[k]), h('div', { class: 'cc-line' }, inp, copyButton(() => inp.value)));
  });

  picker.addEventListener('input', () => {
    const c = parseColor(picker.value)!;
    color = { ...c, a: color.a };
    ctx.error(null);
    paint();
  });

  function paint(skip?: Key) {
    const f = formats(color);
    for (const k of Object.keys(LABELS) as Key[]) {
      if (k !== skip) { inputs[k].value = f[k]; inputs[k].removeAttribute('aria-invalid'); }
    }
    swatchFill.style.background = f.rgb;
    swatch.setAttribute('aria-label', `Colour preview: ${f.hex}${f.name ? ` (${f.name})` : ''}`);
    picker.value = toHex6(color);
    nameOut.textContent = f.name || 'none';
    gamut.hidden = !color.clipped;
    gamut.textContent = color.clipped ? 'This OKLCH colour is outside the sRGB range most screens and HEX codes can show. HEX, RGB and HSL are clipped to the nearest sRGB values.' : '';
    announce(`${f.hex}`);
  }

  const random = button('Random colour', () => {
    const v = crypto.getRandomValues(new Uint8Array(3));
    color = parseColor(`#${Array.from(v, (b) => b.toString(16).padStart(2, '0')).join('')}`)!;
    ctx.error(null);
    paint();
  }, 'ghost', { class: 'btn--sm' });

  root.append(
    css('color-converter', CSS),
    h('div', { class: 'cc-top' },
      h('div', { class: 'stack' }, swatch,
        h('div', { class: 'cc-pick' }, h('div', { class: 'field' }, h('label', { for: picker.id }, 'Picker'), picker), random),
        h('p', { class: 'muted', style: 'font-size:14px' }, 'CSS name: ', nameOut)),
      h('div', { class: 'cc-fields' }, rows, gamut)),
  );
  paint();
}
