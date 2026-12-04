import type { ToolContext } from '../../kit/types';
import { h, button, select, segmented, field, input, textarea, debounce, announce, id } from '../../kit/dom';
import { downloadFile } from '../../kit/download';
import { css } from '../json-formatter/devkit';
import { colorField, COLOR_FIELD_CSS } from '../color-converter/widgets';
import { prepareText, colourWarnings, qrColour, friendlyQrError, dataUrlToBlob, type Ecc, type Mode } from './logic';

const CSS = COLOR_FIELD_CSS + `
.qg-preview { display: grid; place-items: center; padding: 20px; min-height: 280px; background: var(--paper-2); border: 1px solid var(--rule); border-radius: 10px; }
.qg-preview img { width: min(320px, 100%); height: auto; image-rendering: pixelated; box-shadow: 0 1px 2px rgba(0,0,0,0.15); }
.qg-info { font: 400 13px/1.4 var(--mono); color: var(--muted); }
`;

type QR = typeof import('qrcode');

/** PRESET keys: `mode` ('url' or 'text', the starting content type). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: Mode = ctx.preset.mode === 'text' ? 'text' : 'url';
  let ecc: Ecc = 'M';
  let size = 512;
  let qr: QR | null = null;
  let pngBlob: Blob | null = null;
  let svgText = '';
  let seq = 0;

  const text = textarea({ rows: 4, placeholder: mode === 'url' ? 'https://example.com' : 'Any text, up to about 2,900 characters' });
  text.id = id('qg-text');
  const textLabel = h('label', { for: text.id }, mode === 'url' ? 'Web address' : 'Text');
  const modeSeg = segmented('Content type', [{ value: 'url', label: 'URL' }, { value: 'text', label: 'Text' }], mode, (v) => {
    mode = v as Mode; textLabel.textContent = mode === 'url' ? 'Web address' : 'Text'; text.placeholder = mode === 'url' ? 'https://example.com' : 'Any text, up to about 2,900 characters';
    schedule();
  });
  const eccSel = select([{ value: 'L', label: 'L (about 7%)' }, { value: 'M', label: 'M (about 15%)' }, { value: 'Q', label: 'Q (about 25%)' }, { value: 'H', label: 'H (about 30%)' }], ecc, (v) => { ecc = v as Ecc; schedule(); });
  const sizeSel = select(['256', '512', '1024', '2048'].map((v) => ({ value: v, label: `${v} px` })), String(size), (v) => { size = Number(v); schedule(); });
  const margin = input({ type: 'number', min: '0', max: '16', step: '1', value: '4', inputmode: 'numeric' });
  margin.addEventListener('input', () => schedule());
  const bad = (raw: string) => { if (raw.trim()) schedule(); };
  const dark = colorField('Foreground', '#1b1a17', () => schedule(), bad);
  const light = colorField('Background', '#ffffff', () => schedule(), bad);

  const img = h('img', { alt: 'QR code preview', hidden: true }) as HTMLImageElement;
  const empty = h('p', { class: 'dv-empty' }, 'Your QR code appears here.');
  const preview = h('div', { class: 'qg-preview' }, img, empty);
  const info = h('p', { class: 'qg-info' });
  const warnings = h('div', { class: 'stack', style: 'gap:8px' });
  const dlPng = button('Download PNG', () => { if (pngBlob) downloadFile(new File([pngBlob], 'qr-code.png', { type: 'image/png' })); }, '', { disabled: true });
  const dlSvg = button('Download SVG', () => { if (svgText) downloadFile(new File([svgText], 'qr-code.svg', { type: 'image/svg+xml' })); }, 'ghost', { disabled: true });
  const example = button('Try an example', () => { modeSeg.querySelector<HTMLButtonElement>('button')!.click(); text.value = 'https://helpytools.site'; render(); }, 'ghost', { class: 'btn--sm' });
  text.addEventListener('input', () => schedule());

  const clearOut = () => { pngBlob = null; svgText = ''; img.hidden = true; empty.hidden = false; info.textContent = ''; dlPng.disabled = dlSvg.disabled = true; };
  const schedule = debounce(() => render(), 200);

  async function render() {
    const my = ++seq;
    warnings.replaceChildren();
    if (!text.value.trim()) { ctx.error(null); clearOut(); return; }
    let payload: string, warns: string[];
    const m = Number(margin.value);
    try {
      payload = prepareText(text.value, mode);
      if (!dark.valid() || !light.valid()) throw new Error(`"${(!dark.valid() ? dark : light).text.value}" is not a colour. Use a hex code like #1b1a17.`);
      warns = colourWarnings(dark.text.value, light.text.value);
      if (!Number.isInteger(m) || m < 0 || m > 16) throw new Error('The margin must be a whole number from 0 to 16 modules.');
    } catch (e) { ctx.error(e instanceof Error ? e.message : String(e)); clearOut(); return; }
    try {
      if (!qr) { const mod = await import('qrcode'); qr = (mod.default || mod) as QR; }
      const opts = { errorCorrectionLevel: ecc, margin: m, width: size, color: { dark: qrColour(dark.text.value), light: qrColour(light.text.value) } };
      const data = qr.create(payload, { errorCorrectionLevel: ecc });
      const url = await qr.toDataURL(payload, { ...opts, type: 'image/png' });
      const svg = await qr.toString(payload, { ...opts, type: 'svg' });
      if (my !== seq) return;
      ctx.error(null);
      pngBlob = dataUrlToBlob(url);
      svgText = svg;
      img.src = url;
      img.alt = `QR code for ${payload.length > 80 ? `${payload.slice(0, 80)}...` : payload}`;
      img.hidden = false; empty.hidden = true;
      dlPng.disabled = dlSvg.disabled = false;
      const n = data.modules.size;
      info.textContent = `Version ${data.version}, ${n} by ${n} modules, level ${ecc}, ${new TextEncoder().encode(payload).length} bytes encoded.`;
      warnings.replaceChildren(...warns.map((w) => h('p', { class: 'notice' }, w)));
      announce(`QR code ready. ${info.textContent}`);
    } catch (e) {
      if (my !== seq) return;
      ctx.error(friendlyQrError(e)); clearOut();
    }
  }

  margin.id = id('qg-m');
  root.append(
    css('qr-code-generator', CSS),
    h('div', { class: 'split' },
      h('div', { class: 'stack' },
        h('div', { class: 'toolbar' }, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Content'), modeSeg), example),
        h('div', { class: 'field' }, textLabel, text),
        h('div', { class: 'grid-3' }, field('Error correction', eccSel), field('Size', sizeSel), h('div', { class: 'field' }, h('label', { for: margin.id }, 'Margin (modules)'), margin)),
        h('div', { class: 'grid-2' }, dark.el, light.el),
        warnings),
      h('div', { class: 'stack' }, preview, info, h('div', { class: 'row' }, dlPng, dlSvg))),
  );
}
