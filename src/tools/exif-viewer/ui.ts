import type { ToolContext } from '../../kit/types';
import { h, button, copyButton, announce } from '../../kit/dom';
import { downloadFile } from '../../kit/download';
import { makeFile, baseName } from '../../kit/files';
import { imageQueue, imageStyles, previewUrl } from '../convert-image/client';
import { sniff } from '../convert-image/formats';
import { readMetadata } from '../remove-exif/read';
import { summaryRows, gpsOf, toDms, showValue } from './logic';

const GROUPS: [string, string][] = [['ifd0', 'Image (IFD0)'], ['exif', 'Camera and exposure (EXIF)'], ['gps', 'Location (GPS)'], ['interop', 'Interoperability'], ['iptc', 'IPTC'], ['xmp', 'XMP'], ['icc', 'Colour profile (ICC)'], ['jfif', 'JFIF'], ['ihdr', 'PNG header']];

export function mount(root: HTMLElement, ctx: ToolContext) {
  const out = h('div', { class: 'stack' });
  let url = '';
  const show = async (file: File) => {
    ctx.error(null);
    if (url) URL.revokeObjectURL(url);
    out.replaceChildren(h('p', { class: 'muted' }, 'Reading…'));
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!sniff(bytes)) { out.replaceChildren(); ctx.error(`${file.name} is not a photo this tool can read. Try a JPG, HEIC, PNG, WebP or TIFF file.`); return; }
    const [flat, groups] = await Promise.all([readMetadata(bytes), readMetadata(bytes, { full: true })]);
    url = await previewUrl(file, 600).catch(() => '');
    const thumb = url ? h('img', { src: url, alt: `Preview of ${file.name}`, style: 'max-height:220px;width:auto;border-radius:6px' }) : null;
    if (!flat || !Object.keys(flat).length) {
      out.replaceChildren(h('div', { class: 'panel stack' }, thumb, h('p', null, `${file.name} has no EXIF, XMP or IPTC metadata. It may have been stripped by an app, or it is a screenshot.`)));
      announce('No metadata found.');
      return;
    }
    const rows = summaryRows(flat);
    const gps = gpsOf(flat);
    const json = JSON.stringify(groups, (_k, v) => (v instanceof Uint8Array ? `${v.byteLength} bytes` : v), 2);
    const gpsBlock = gps ? h('section', { class: 'panel stack', 'aria-label': 'Location' },
      h('h2', { style: 'font-size:18px' }, 'Location'),
      h('p', { class: 'notice', style: 'border-color:var(--amber);' }, 'This photo records where it was taken. Anyone you send the original to can read it. Use Remove EXIF and location to clean it.'),
      h('dl', { class: 'kv' },
        h('dt', null, 'Decimal'), h('dd', { class: 'mono', 'data-gps': '' }, `${gps.lat.toFixed(6)}, ${gps.lon.toFixed(6)}`),
        h('dt', null, 'Degrees'), h('dd', { class: 'mono' }, `${toDms(gps.lat, true)}, ${toDms(gps.lon, false)}`),
        gps.alt !== undefined ? [h('dt', null, 'Altitude'), h('dd', { class: 'mono' }, `${Math.round(gps.alt * 10) / 10} m`)] : null),
      h('div', { class: 'row' }, copyButton(() => `${gps.lat.toFixed(6)}, ${gps.lon.toFixed(6)}`, 'Copy coordinates'),
        h('a', { class: 'btn btn--ghost btn--sm', href: `https://www.openstreetmap.org/?mlat=${gps.lat.toFixed(6)}&mlon=${gps.lon.toFixed(6)}#map=15/${gps.lat.toFixed(6)}/${gps.lon.toFixed(6)}`, target: '_blank', rel: 'noopener noreferrer' }, 'Open in OpenStreetMap')),
      h('p', { class: 'muted', style: 'font-size:13px' }, 'The map link opens only if you click it. Nothing is loaded from a map server here.')) : null;
    const details = GROUPS.filter(([k]) => groups && groups[k] && Object.keys(groups[k] as object).length).map(([k, label]) => {
      const entries = Object.entries(groups![k] as Record<string, unknown>);
      return h('details', { class: 'panel' }, h('summary', { style: 'cursor:pointer;font-weight:600' }, `${label} (${entries.length})`),
        h('div', { class: 'table-wrap', style: 'margin-top:10px' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Field'), h('th', { scope: 'col' }, 'Value'))),
          h('tbody', null, entries.map(([f, v]) => h('tr', null, h('td', { class: 'mono' }, f), h('td', null, showValue(v).slice(0, 400))))))));
    });
    out.replaceChildren(
      h('div', { class: 'panel stack' }, h('div', { class: 'row', style: 'align-items:flex-start;gap:20px' }, thumb,
        h('div', { class: 'stack', style: 'flex:1 1 260px' }, h('h2', { style: 'font-size:18px;word-break:break-all' }, file.name),
          rows.length ? h('dl', { class: 'kv' }, rows.map((r) => [h('dt', null, r.label), h('dd', null, r.value)])) : h('p', { class: 'muted' }, 'No camera fields.')))),
      gpsBlock as HTMLElement,
      ...details,
      h('div', { class: 'row' }, copyButton(() => json, 'Copy all as JSON'), button('Save as JSON', () => downloadFile(makeFile(json, `${baseName(file.name)}-metadata.json`, 'application/json')), 'ghost', { class: 'btn--sm' })),
    );
    announce(gps ? 'Metadata read. This photo has a location.' : 'Metadata read.');
  };
  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, multiple: false, label: 'Drop a photo to inspect', wrongType: 'This tool reads JPG, HEIC, PNG, WebP, AVIF and TIFF photos.', onSelect: (f) => void show(f), onChange: (f) => { if (!f.length) out.replaceChildren(); } });
  root.append(...[imageStyles()].filter(Boolean) as Node[], queue.el, out);
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles.slice(0, 1));
  return () => { if (url) URL.revokeObjectURL(url); queue.destroy(); };
}
