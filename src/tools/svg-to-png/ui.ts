import type { ToolContext } from '../../kit/types';
import { h, field, input, checkbox, segmented } from '../../kit/dom';
import { makeFile, renameExt } from '../../kit/files';
import { plural } from '../../kit/format';
import { imageQueue, imageStyles, runControls, rasterizeSvg, encodePixels, sizeStatement, took, isAbort } from '../convert-image/client';
import { parseDim } from '../resize-image/logic';
import { prepareSvg, outputSize } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let mode: 'scale' | 'width' = 'scale';
  let scale = 2;
  const queue = imageQueue({ ctx, accept: ctx.meta.accepts!, label: 'Drop SVG files here', wrongType: 'This tool opens SVG files.', onChange: (f) => controls.setEnabled(f.length > 0) });
  const scaleSeg = segmented('Scale', [1, 2, 3, 4, 8].map((s) => ({ value: String(s), label: `${s}x` })), '2', (v) => (scale = Number(v)));
  const width = input({ type: 'number', inputmode: 'numeric', min: '1', max: '8000', value: '1024' });
  const widthField = field('Width (px)', width, 'Height follows the SVG’s shape.');
  const scaleBox = h('div', { class: 'stack', style: 'gap:6px' }, h('span', { class: 'label' }, 'Scale'), scaleSeg);
  const modeSeg = segmented('Size by', [{ value: 'scale', label: 'Scale' }, { value: 'width', label: 'Exact width' }], mode, (v) => { mode = v as 'scale' | 'width'; paint(); });
  const transparent = checkbox('Transparent background', true, () => paint());
  const colour = input({ type: 'color', value: '#ffffff' });
  const colourField = field('Background colour', colour);
  const paint = () => { scaleBox.hidden = mode !== 'scale'; widthField.hidden = mode !== 'width'; colourField.hidden = transparent.input.checked; };

  const controls = runControls('Convert to PNG', async (signal, prog) => {
    ctx.reset();
    const inputs = [...queue.files];
    const t0 = performance.now();
    const W = parseDim(width.value, 8000);
    if (mode === 'width' && !W) { ctx.error('Enter a width in pixels.'); return; }
    const outs: File[] = [];
    const rows: { name: string; before: number; after: number; note: string }[] = [];
    const bad: string[] = [];
    try {
      for (let i = 0; i < inputs.length; i++) {
        if (signal.aborted) return;
        const f = inputs[i];
        prog.set(i / inputs.length, `Drawing ${f.name}`);
        try {
          const prep = prepareSvg(await f.text());
          if (!prep) throw new Error(`${f.name} is not a valid SVG file.`);
          const size = outputSize(prep.width, prep.height, mode === 'scale' ? { mode, scale } : { mode, width: W! });
          const px = await rasterizeSvg(f, { width: size.width, background: transparent.input.checked ? null : colour.value, name: f.name });
          const png = await encodePixels(px, 'png', { optimize: true }, signal);
          const out = makeFile(png, renameExt(f.name, 'png'), 'image/png');
          outs.push(out);
          rows.push({ name: out.name, before: f.size, after: out.size, note: `${px.width}×${px.height}` });
        } catch (e) {
          if (isAbort(e)) throw e;
          bad.push(e instanceof Error ? e.message : `${f.name} could not be drawn.`);
        }
      }
      if (bad.length) ctx.error(bad.length === 1 ? bad[0] : `${plural(bad.length, 'file')} could not be drawn. ${bad.slice(0, 3).join(' ')}`);
      if (!outs.length) return;
      const st = sizeStatement(rows);
      ctx.emitResult({ files: outs, summary: `Rendered ${plural(outs.length, 'PNG')}${mode === 'scale' ? ` at ${scale}x` : ` ${W} px wide`}.` });
      ctx.statement({ title: 'SVG to PNG statement', lines: st.lines, total: { label: 'FILES', value: String(outs.length) }, note: took(t0) });
    } catch (e) { if (!isAbort(e)) ctx.error(e instanceof Error ? e.message : String(e)); }
  });
  root.append(...[imageStyles()].filter(Boolean) as Node[], queue.el,
    h('div', { class: 'panel stack' }, h('div', { class: 'stack', style: 'gap:6px' }, h('span', { class: 'label' }, 'Size by'), modeSeg), scaleBox, widthField, transparent, colourField),
    controls.el);
  paint();
  if (ctx.initialFiles.length) queue.add(ctx.initialFiles);
  return () => queue.destroy();
}
