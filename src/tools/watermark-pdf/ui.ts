import type { ToolContext } from '../../kit/types';
import { h, field, input, segmented, range, checkbox, button } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt, pickFiles } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let kind: 'text' | 'image' = 'text';
  let image: File | null = null;
  const textIn = input({ value: 'CONFIDENTIAL', autocomplete: 'off' });
  const sizeIn = input({ type: 'number', min: '8', max: '200', step: '1', value: '56', inputmode: 'numeric' });
  const color = input({ type: 'color', value: '#b45f06', class: '' });
  const opLabel = h('span', null, '25%');
  let opacity = 0.25;
  const op = range(5, 100, 1, 25, (v) => { opacity = v / 100; opLabel.textContent = `${v}%`; });
  const angleIn = input({ type: 'number', min: '-180', max: '180', step: '1', value: '45', inputmode: 'numeric' });
  const scaleIn = input({ type: 'number', min: '5', max: '100', step: '1', value: '40', inputmode: 'numeric' });
  const tile = checkbox('Tile across the page');
  const pagesIn = input({ placeholder: 'All pages', autocomplete: 'off', spellcheck: false });
  const imgName = h('span', { class: 'muted', style: 'font-size:14px' }, 'No image chosen');
  const pickImg = button('Choose PNG or JPG', async () => {
    const [f] = await pickFiles({ accept: ['image/png', 'image/jpeg', '.png', '.jpg', '.jpeg'] });
    if (!f) return;
    if (!/\.(png|jpe?g)$/i.test(f.name)) { ctx.error(`${f.name} is not a PNG or JPG image.`); return; }
    image = f; imgName.textContent = f.name; ctx.error(null);
  }, 'ghost', { class: 'btn--sm' });
  const opField = field('Opacity', op);
  opField.querySelector('label')!.append(' (', opLabel, ')');
  const textBox = h('div', { class: 'grid-3' }, field('Watermark text', textIn), field('Font size (pt)', sizeIn), field('Colour', color));
  const imgBox = h('div', { class: 'grid-3', hidden: true }, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Image'), h('div', { class: 'row' }, pickImg, imgName)), field('Width (% of page)', scaleIn));
  const seg = segmented('Watermark type', [{ value: 'text', label: 'Text' }, { value: 'image', label: 'Image' }], kind, (v) => { kind = v as 'text' | 'image'; textBox.hidden = kind !== 'text'; imgBox.hidden = kind !== 'image'; });
  const shell = pdfShell({
    root, ctx, multiple: true, dropLabel: 'Drop PDFs to watermark', dropHint: 'One or many. Nothing is uploaded.', actionLabel: 'Add watermark',
    async onFiles(_f, added) { for (const f of added) { const d = await openPdf(f, f.name); void closePdf(d); } },
    validate() {
      if (kind === 'text' && !textIn.value.trim()) return 'Type the watermark text.';
      if (kind === 'image' && !image) return 'Choose a PNG or JPG image for the watermark.';
      const a = Number(angleIn.value);
      if (!Number.isFinite(a) || a < -180 || a > 180) return 'The angle must be between -180 and 180 degrees.';
      return null;
    },
    async run(files, job) {
      const inputs = await Promise.all(files.map(async (f) => ({ name: f.name, bytes: await f.arrayBuffer() })));
      const img = kind === 'image' && image ? { bytes: await image.arrayBuffer(), png: /\.png$/i.test(image.name) } : undefined;
      const out = await runJob<ArrayBuffer[]>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), {
        files: inputs, kind, text: textIn.value, size: Math.max(8, Math.min(200, Number(sizeIn.value) || 56)), color: color.value, image: img,
        scale: Math.max(0.05, Math.min(1, (Number(scaleIn.value) || 40) / 100)), opacity, angle: Number(angleIn.value) || 0, tile: tile.input.checked, pages: pagesIn.value,
      }, { signal: job.signal, onProgress: job.progress, transfer: inputs.map((i) => i.bytes) });
      const results = out.map((b, i) => makeFile(b, renameExt(files[i].name, 'pdf', '-watermarked'), 'application/pdf'));
      ctx.emitResult({ files: results, summary: `Watermarked ${plural(files.length, 'file')}.` });
      ctx.statement({ title: 'Watermark statement', lines: [{ label: 'Mark', value: kind === 'text' ? textIn.value.slice(0, 22) : (image?.name || '').slice(0, 22) }, { label: 'Opacity', value: `${Math.round(opacity * 100)}%` }, { label: 'Angle', value: `${Number(angleIn.value) || 0}°` }, { label: 'Layout', value: tile.input.checked ? 'tiled' : 'centred' }, { label: 'Size out', value: formatBytes(results.reduce((n, r) => n + r.size, 0)) }], total: { label: 'FILES', value: String(files.length) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.options.append(h('div', { class: 'panel stack' },
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Type'), seg), textBox, imgBox,
    h('div', { class: 'grid-3' }, opField, field('Angle (degrees)', angleIn), field('Pages', pagesIn, 'For example 1-3,8. Empty means all.')), tile));
}
