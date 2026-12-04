import type { ToolContext } from '../../kit/types';
import { h, field, textarea, segmented, copyButton, debounce, announce } from '../../kit/dom';
import { formatBytes } from '../../kit/format';
import { makeFile, mimeOf } from '../../kit/files';
import { imageQueue, imageStyles } from '../convert-image/client';
import { sniff } from '../convert-image/formats';
import { bytesToBase64, snippets, parseBase64Image } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const urls: string[] = [];
  const keep = (u: string) => { urls.push(u); return u; };
  const encOut = h('div', { class: 'stack' });
  const outBlock = (label: string, text: string) => {
    const ta = textarea({ readonly: true, rows: 3, style: 'min-height:84px' });
    ta.value = text.length > 400_000 ? `${text.slice(0, 400_000)}…` : text;
    return h('div', { class: 'code-out' }, field(label, ta), copyButton(() => text));
  };
  const encode = async (file: File) => {
    ctx.error(null);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!sniff(bytes)) { encOut.replaceChildren(); ctx.error(`${file.name} is not an image this tool recognises.`); return; }
    const mime = mimeOf(file);
    const s = snippets(`data:${mime};base64,${bytesToBase64(bytes)}`, file.name.replace(/\.[^.]+$/, ''));
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    encOut.replaceChildren(
      h('div', { class: 'stat-row' }, h('div', { class: 'stat' }, h('span', null, 'File'), h('b', null, formatBytes(file.size))), h('div', { class: 'stat' }, h('span', null, 'As Base64'), h('b', { 'data-b64-size': '' }, formatBytes(s.dataUrl.length)))),
      file.size > 1_000_000 ? h('p', { class: 'notice' }, 'This image is over 1 MB. Embedding it as text makes pages slow to load; linking the file is usually better.') : null as never,
      h('div', { class: 'preview', style: 'min-height:120px;padding:12px' }, h('img', { src: keep(URL.createObjectURL(file)), alt: `Preview of ${file.name}`, style: 'max-height:200px;width:auto' })),
      outBlock('Data URL', s.dataUrl), outBlock('Base64 only', s.base64), outBlock('CSS', s.css), outBlock('HTML', s.html), outBlock('Markdown', s.markdown));
    announce(`Encoded ${file.name}.`);
  };
  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, multiple: false, label: 'Drop an image to encode', onSelect: (f) => void encode(f), onChange: (f) => { if (!f.length) encOut.replaceChildren(); } });

  const input = textarea({ rows: 6, placeholder: 'data:image/png;base64,iVBORw0KGgo…' });
  const decOut = h('div', { class: 'stack', 'aria-live': 'polite' });
  const decode = () => {
    const r = parseBase64Image(input.value);
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    if (!input.value.trim()) { decOut.replaceChildren(); ctx.reset(); return; }
    if (!r.ok) { decOut.replaceChildren(h('p', { class: 'notice notice--err' }, r.error)); ctx.reset(); return; }
    const file = makeFile(r.bytes, `decoded.${r.ext}`, r.mime);
    decOut.replaceChildren(h('p', { class: 'mono muted', style: 'font-size:13px' }, `${r.mime}, ${formatBytes(r.bytes.length)}`),
      h('div', { class: 'preview', style: 'min-height:120px;padding:12px' }, h('img', { src: keep(URL.createObjectURL(file)), alt: 'Decoded image', style: 'max-height:260px;width:auto' })));
    ctx.emitResult({ files: [file], summary: `Decoded a ${r.ext.toUpperCase()} image, ${formatBytes(r.bytes.length)}.` });
  };
  input.addEventListener('input', debounce(decode, 250));

  const encPane = h('div', { class: 'stack' }, queue.el, encOut);
  const decPane = h('div', { class: 'stack', hidden: true }, field('Base64 or data URL', input, 'Raw Base64, a data URL, or CSS url() or <img> code containing one.'), decOut);
  const mode = segmented('Direction', [{ value: 'enc', label: 'Image to Base64' }, { value: 'dec', label: 'Base64 to image' }], 'enc', (v) => { encPane.hidden = v !== 'enc'; decPane.hidden = v !== 'dec'; ctx.reset(); ctx.error(null); });
  root.append(...[imageStyles()].filter(Boolean) as Node[], mode, encPane, decPane);
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles.slice(0, 1));
  return () => { urls.forEach((u) => URL.revokeObjectURL(u)); queue.destroy(); };
}
