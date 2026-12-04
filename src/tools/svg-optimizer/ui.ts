import type { ToolContext } from '../../kit/types';
import { h, field, select, checkbox, copyButton, announce } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { formatBytes, sizeChange, plural } from '../../kit/format';
import { makeFile } from '../../kit/files';
import { imageQueue, imageStyles, runControls, sizeStatement, took, isAbort } from '../convert-image/client';
import { DEFAULTS, type SvgOptions } from './logic';
import type { In, Out } from './worker';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const opts: SvgOptions = { ...DEFAULTS };
  const tick = (label: string, key: keyof SvgOptions) => checkbox(label, opts[key] as boolean, (v) => { (opts as unknown as Record<string, unknown>)[key] = v; });
  const precision = select(['0', '1', '2', '3', '4', '5'].map((v) => ({ value: v, label: `${v} decimal${v === '1' ? '' : 's'}` })), String(opts.precision), (v) => (opts.precision = Number(v)));
  const compare = h('div', { class: 'stack' });
  const urls: string[] = [];
  let last: { input: File; output: File; text: string }[] = [];
  const showCompare = (i: number) => {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    const x = last[i];
    if (!x) { compare.replaceChildren(); return; }
    const a = URL.createObjectURL(x.input), b = URL.createObjectURL(x.output);
    urls.push(a, b);
    const pane = (title: string, src: string, size: number) => h('figure', { class: 'stack', style: 'margin:0;gap:6px' },
      h('div', { class: 'preview', style: 'min-height:180px;padding:12px' }, h('img', { src, alt: `${title} ${x.input.name}`, style: 'max-height:280px;width:auto' })),
      h('figcaption', { class: 'mono muted', style: 'font-size:13px' }, `${title}: ${formatBytes(size)}`));
    compare.replaceChildren(h('h2', { style: 'font-size:18px' }, `Before and after: ${x.input.name}`),
      h('div', { class: 'grid-2' }, pane('Before', a, x.input.size), pane('After', b, x.output.size)),
      h('div', { class: 'code-out' }, h('pre', { class: 'out', style: 'max-height:260px', tabindex: '0', 'aria-label': 'Optimised SVG code' }, x.text), copyButton(() => x.text, 'Copy code')));
  };
  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, label: 'Drop SVG files here', wrongType: 'This tool opens SVG files.',
    onChange: (f) => { controls.setEnabled(f.length > 0); if (!f.length) compare.replaceChildren(); },
    onSelect: (f) => { const i = last.findIndex((x) => x.input === f); if (i >= 0) showCompare(i); } });
  const controls = runControls('Optimise', async (signal, prog) => {
    ctx.reset();
    const inputs = [...queue.files];
    const t0 = performance.now();
    try {
      const files = await Promise.all(inputs.map(async (f) => ({ name: f.name, text: await f.text() })));
      const res = await runJob<Out[]>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), { files, options: { ...opts } } satisfies In, { signal, onProgress: (p, l) => prog.set(p, l) });
      const bad = res.filter((r) => !r.ok).map((r) => r.error!);
      if (bad.length) ctx.error(bad.join(' '));
      last = res.flatMap((r, i) => (r.ok ? [{ input: inputs[i], output: makeFile(r.data!, inputs[i].name, 'image/svg+xml'), text: r.data! }] : []));
      if (!last.length) return;
      const st = sizeStatement(last.map((x) => ({ name: x.input.name, before: x.input.size, after: x.output.size, note: `${formatBytes(x.input.size)} to ${formatBytes(x.output.size)}` })));
      const summary = `Optimised ${plural(last.length, 'SVG')}: ${st.saved > 0 ? `${formatBytes(st.saved)} saved (${sizeChange(st.before, st.after)})` : 'no savings'}.`;
      ctx.emitResult({ files: last.map((x) => x.output), summary });
      ctx.statement({ title: 'SVG statement', lines: st.lines, total: st.total, note: `SVGO, precision ${opts.precision}. ${took(t0)}` });
      announce(summary);
      showCompare(Math.max(0, last.findIndex((x) => x.input === inputs[queue.selected])));
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });
  root.append(...[imageStyles()].filter(Boolean) as Node[], queue.el,
    h('div', { class: 'panel stack' }, h('div', { class: 'im-opts' }, field('Precision', precision, 'Decimal places kept in coordinates.')),
      h('div', { class: 'grid-2', style: 'gap:0 16px' }, tick('Run several passes', 'multipass'), tick('Shorten colours', 'colors'), tick('Clean up ids', 'ids'), tick('Merge paths', 'mergePaths'),
        tick('Remove width and height (keep viewBox)', 'removeDimensions'), tick('Remove title (hurts accessibility)', 'removeTitle'), tick('Pretty print', 'pretty'))),
    controls.el, compare);
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => { urls.forEach((u) => URL.revokeObjectURL(u)); queue.destroy(); };
}
