import type { ToolContext } from '../../kit/types';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h, field, select, segmented, range } from '../../kit/dom';
import { JobAborted } from '../../kit/job';
import { makeFile, baseName } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { pagePicker, type PagePicker } from '../merge-pdf/shared/selectui';
import { renderScale, imageName } from './logic';

/** PRESET keys: `format` ('jpg' or 'png', the starting image format). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let doc: PDFDocumentProxy | null = null;
  let picker: PagePicker | null = null;
  let fmt = ctx.preset.format === 'png' ? 'png' : 'jpg';
  let quality = 0.88;
  const stage = h('div', { class: 'stack' });
  const dpiSel = select([{ value: '72', label: '72 DPI (page size)' }, { value: '96', label: '96 DPI' }, { value: '150', label: '150 DPI (screens)' }, { value: '200', label: '200 DPI' }, { value: '300', label: '300 DPI (print)' }], '150');
  const qLabel = h('span', null, '88');
  const q = range(50, 100, 1, 88, (v) => { quality = v / 100; qLabel.textContent = String(v); });
  const qField = field('JPG quality', q);
  qField.querySelector('label')!.append(' (', qLabel, ')');
  const seg = segmented('Image format', [{ value: 'jpg', label: 'JPG' }, { value: 'png', label: 'PNG' }], fmt, (v) => { fmt = v; qField.hidden = v !== 'jpg'; shell.go.textContent = `Convert to ${v.toUpperCase()}`; });
  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a PDF', actionLabel: 'Convert to JPG',
    async onFiles(files) {
      picker?.destroy(); picker = null; void closePdf(doc); doc = null; stage.replaceChildren();
      if (!files[0]) return;
      doc = await openPdf(files[0], files[0].name);
      picker = await pagePicker(doc, { label: 'Pages to convert', initial: 'all' });
      stage.append(picker.el);
    },
    validate: () => picker?.error() || (picker && !picker.pages().length ? 'Select at least one page to convert.' : null),
    async run(files, job) {
      const f = files[0];
      const pages = picker!.pages();
      const dpi = Number(dpiSel.value);
      const out: File[] = [];
      let capped = 0;
      const base = baseName(f.name);
      for (let i = 0; i < pages.length; i++) {
        if (job.signal.aborted) throw new JobAborted();
        job.progress(i / pages.length, `Page ${pages[i]} (${i + 1} of ${pages.length})`);
        const page = await doc!.getPage(pages[i]);
        const vp1 = page.getViewport({ scale: 1 });
        const s = renderScale(vp1.width, vp1.height, dpi);
        if (s.capped) capped++;
        const vp = page.getViewport({ scale: s.scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
        const task = page.render({ canvas, viewport: vp, background: '#ffffff' } as Parameters<typeof page.render>[0]);
        const stop = () => task.cancel();
        job.signal.addEventListener('abort', stop);
        try { await task.promise; } catch (e) { if (job.signal.aborted) throw new JobAborted(); throw e; } finally { job.signal.removeEventListener('abort', stop); page.cleanup(); }
        const mime = fmt === 'png' ? 'image/png' : 'image/jpeg';
        const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, mime, fmt === 'png' ? undefined : quality));
        canvas.width = canvas.height = 0;
        if (!blob) throw new Error(`Page ${pages[i]} could not be turned into an image. Try a lower DPI.`);
        out.push(makeFile(blob, imageName(base, pages[i], doc!.numPages, fmt), mime));
      }
      const total = out.reduce((n, x) => n + x.size, 0);
      ctx.emitResult({ files: out, summary: `${plural(out.length, `${fmt.toUpperCase()} image`)} at ${dpi} DPI.${capped ? ` ${plural(capped, 'page')} were scaled down to stay within browser limits.` : ''}` });
      ctx.statement({ title: 'Render statement', lines: [{ label: 'File', value: f.name }, { label: 'Format', value: fmt.toUpperCase() }, { label: 'Resolution', value: `${dpi} DPI` }, { label: 'Output size', value: formatBytes(total) }], total: { label: 'IMAGES', value: String(out.length) }, note: tookNote(job.elapsed()) });
    },
  });
  qField.hidden = fmt !== 'jpg';
  shell.go.textContent = `Convert to ${fmt.toUpperCase()}`;
  shell.options.append(h('div', { class: 'panel stack' }, h('div', { class: 'toolbar' }, h('div', { class: 'field' }, h('span', { class: 'label' }, 'Format'), seg), field('Resolution', dpiSel), h('div', { style: 'flex:1 1 200px' }, qField))));
  shell.stage.append(stage);
}
