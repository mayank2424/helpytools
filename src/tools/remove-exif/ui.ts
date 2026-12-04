import type { ToolContext } from '../../kit/types';
import { h, checkbox, announce } from '../../kit/dom';
import { formatBytes, plural } from '../../kit/format';
import { makeFile, mimeOf } from '../../kit/files';
import { imageQueue, imageStyles, runControls, took, isAbort } from '../convert-image/client';
import { describeFound, stripAny } from './logic';
import { readMetadata } from './read';
import { sniff } from '../convert-image/formats';

const CSS = `
.rx-card { border: 1px solid var(--rule); border-radius: 8px; background: var(--card); padding: 14px 16px; }
.rx-card h3 { font: 600 15px/1.3 var(--mono); margin-bottom: 8px; word-break: break-all; }
.rx-hot { color: var(--amber-text); font-weight: 600; }
.rx-hot dt { color: var(--amber-text); }
.rx-tag { display: inline-block; font: 600 11px/1 var(--mono); letter-spacing: 0.06em; text-transform: uppercase; padding: 4px 6px; border-radius: 4px; background: var(--amber-soft); color: var(--amber-text); margin-left: 6px; vertical-align: middle; }
.rx-ok { color: var(--ok); font: 500 13px/1.4 var(--mono); margin-top: 8px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const report = h('div', { class: 'stack' });
  const keepO = checkbox('Keep orientation (so sideways photos stay upright)', true);
  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, label: 'Drop photos to clean', wrongType: 'This tool cleans JPG, PNG, WebP, HEIC and AVIF files.', onChange: (f) => { controls.setEnabled(f.length > 0); void scan(f); } });

  let scanId = 0;
  const scan = async (files: File[]) => {
    const id = ++scanId;
    const cards = await Promise.all(files.map(async (f) => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      if (!sniff(bytes)) return h('section', { class: 'rx-card', 'aria-label': `Metadata in ${f.name}` }, h('h3', null, f.name), h('p', { class: 'muted', style: 'font-size:14px' }, 'Not a photo this tool can read.'));
      const found = describeFound(await readMetadata(bytes));
      return h('section', { class: 'rx-card', 'aria-label': `Metadata in ${f.name}` },
        h('h3', null, f.name, found.some((x) => x.sensitive && x.label.startsWith('Location')) ? h('span', { class: 'rx-tag' }, 'Has location') : null),
        found.length
          ? h('dl', { class: 'kv' }, found.map((x) => [h('dt', { class: x.sensitive ? 'rx-hot' : '' }, x.label), h('dd', { class: x.sensitive ? 'rx-hot' : '' }, x.value)]))
          : h('p', { class: 'muted', style: 'font-size:14px' }, 'No camera data found. Text chunks or comments, if any, are still removed.'));
    }));
    if (id === scanId) report.replaceChildren(...(cards.length ? [h('h2', { style: 'font-size:18px' }, 'What these photos give away'), ...cards] : []));
  };

  const controls = runControls('Remove metadata', async (signal, prog) => {
    ctx.reset();
    const inputs = [...queue.files];
    const t0 = performance.now();
    const outs: File[] = [];
    const lines: { label: string; value: string }[] = [];
    const bad: string[] = [];
    let before = 0, after = 0, gpsGone = 0;
    try {
      for (let i = 0; i < inputs.length; i++) {
        if (signal.aborted) return;
        const f = inputs[i];
        prog.set(i / inputs.length, `Cleaning ${f.name}`);
        try {
          const bytes = new Uint8Array(await f.arrayBuffer());
          const hadGps = !!(await readMetadata(bytes))?.latitude;
          const r = stripAny(bytes, f.name, keepO.input.checked);
          const check = await readMetadata(r.bytes);
          if (check?.latitude) throw new Error(`${f.name}: location data was still found after cleaning, so it was not saved.`);
          if (hadGps) gpsGone++;
          const out = makeFile(r.bytes, f.name, mimeOf(f));
          outs.push(out); before += f.size; after += out.size;
          lines.push({ label: f.name, value: r.removed.length ? `${hadGps ? 'GPS + ' : ''}${plural(r.removed.length, 'block')} removed` : 'nothing found' });
        } catch (e) { bad.push(e instanceof Error ? e.message : String(e)); }
      }
      if (bad.length) ctx.error(bad.join(' '));
      if (!outs.length) return;
      const summary = `Cleaned ${plural(outs.length, 'photo')}${gpsGone ? `, location removed from ${gpsGone}` : ''}. Image data untouched.`;
      ctx.emitResult({ files: outs, summary });
      ctx.statement({ title: 'Metadata removal statement', lines: lines.slice(0, 12), total: { label: 'LOCATIONS REMOVED', value: String(gpsGone) }, note: `${formatBytes(before - after)} of metadata cut, no re-encoding, checked after cleaning. ${took(t0)}` });
      announce(summary);
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });

  root.append(h('style', null, CSS), ...[imageStyles()].filter(Boolean) as Node[], queue.el, h('div', { class: 'panel' }, keepO), controls.el, report);
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => queue.destroy();
}
