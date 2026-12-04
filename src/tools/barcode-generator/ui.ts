import type { ToolContext } from '../../kit/types';
import { h, field, input, select, button, debounce, announce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { encode, barcodeSvg, type Symbology } from './logic';

const css = `
.dv-bc { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 16px; align-items: start; }
.dv-bc__stage { display: grid; place-items: center; min-height: 240px; padding: 20px; border: 1px solid var(--line); border-radius: 18px; background: #fff; overflow: auto; }
.dv-bc__stage svg { max-width: 100%; height: auto; }
.dv-bc__chk { display: inline-flex; align-items: center; gap: 8px; font-size: 14.5px; min-height: 40px; }
@media (max-width: 860px) { .dv-bc { grid-template-columns: minmax(0, 1fr); } }
`;
const SAMPLES: Record<Symbology, string> = { code128: 'HELPY-2026-0042', ean13: '400638133393', upca: '03600029145' };

export function mount(root: HTMLElement, ctx: ToolContext) {
  const kind = select([{ value: 'code128', label: 'Code 128 (text and numbers)' }, { value: 'ean13', label: 'EAN-13 (products)' }, { value: 'upca', label: 'UPC-A (products, US and Canada)' }], 'code128', () => { text.value = SAMPLES[kind.value as Symbology]; draw(); });
  const text = input({ type: 'text', value: SAMPLES.code128, maxlength: '80', autocomplete: 'off', spellcheck: 'false', 'data-bc-text': '' });
  const scale = select([{ value: '2', label: 'Narrow' }, { value: '3', label: 'Medium' }, { value: '4', label: 'Wide' }], '3', () => draw());
  const height = select([{ value: '70', label: 'Short' }, { value: '110', label: 'Medium' }, { value: '160', label: 'Tall' }], '110', () => draw());
  const show = h('input', { type: 'checkbox', checked: true }) as HTMLInputElement;
  const stage = h('div', { class: 'dv-bc__stage', 'data-bc-stage': '' });
  const note = h('p', { class: 'muted', style: 'font-size:13.5px', 'aria-live': 'polite', 'data-bc-note': '' });
  let svg = '', value = '';
  kind.setAttribute('data-bc-kind', '');

  function draw() {
    try {
      const b = encode(kind.value as Symbology, text.value);
      svg = barcodeSvg(b, { scale: Number(scale.value), height: Number(height.value), showText: show.checked });
      value = b.text;
      stage.innerHTML = svg;
      ctx.error(null);
      note.textContent = kind.value === 'code128' ? `Encodes "${b.text}".` : `Full number: ${b.text} (the last digit is the check digit).`;
    } catch (e) { svg = ''; stage.replaceChildren(); note.textContent = ''; ctx.error(e instanceof Error ? e.message : String(e)); }
  }
  async function png(): Promise<File> {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('Could not draw the barcode.')); img.src = url; });
      const c = document.createElement('canvas'); c.width = img.naturalWidth * 3; c.height = img.naturalHeight * 3;
      const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the picture.'))), 'image/png'));
      return makeFile(blob, `barcode-${value.replace(/[^\w.-]+/g, '_').slice(0, 40)}.png`, 'image/png');
    } finally { URL.revokeObjectURL(url); }
  }
  text.addEventListener('input', debounce(draw, 120)); show.addEventListener('change', draw);
  root.append(h('style', null, css), h('div', { class: 'dv-bc' },
    h('div', { class: 'panel stack' }, field('Barcode type', kind), field('Text or number', text), field('Bar width', scale), field('Height', height), h('label', { class: 'dv-bc__chk' }, show, 'Show the text under the bars')),
    h('div', { class: 'stack' }, stage, note, h('div', { class: 'row' },
      button('Download PNG', async () => { if (!svg) return; try { ctx.emitResult({ files: [await png()], summary: 'Barcode saved as a PNG.' }); announce('Barcode ready'); } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); } }),
      button('Download SVG', () => { if (svg) ctx.emitResult({ files: [makeFile(svg, `barcode-${value.replace(/[^\w.-]+/g, '_').slice(0, 40)}.svg`, 'image/svg+xml')], summary: 'Barcode saved as an SVG.' }); }, 'ghost')))));
  draw();
}
