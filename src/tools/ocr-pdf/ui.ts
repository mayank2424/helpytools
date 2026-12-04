import type { ToolContext } from '../../kit/types';
import { h, checkbox, copyButton, announce } from '../../kit/dom';
import { runJob, JobAborted } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { plural } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { ocrGate, getOcr, stopOcr, onRecognize, OCR_NAME, OCR_MB } from './engine';
import { baselineAt, ocrScale, joinPages, hasText, type OcrPage, type Word, type Matrix } from './logic';
import type { Input } from './worker';


export function mount(root: HTMLElement, ctx: ToolContext) {
  const gate = ocrGate();
  let engineOk = false;
  gate.ready.then(() => { engineOk = true; });
  root.append(gate.el);
  const skip = checkbox('Skip pages that already have text', true);
  let text = '';
  const outEl = h('pre', { class: 'out', tabindex: '0', 'aria-label': 'Recognised text' });
  const outWrap = h('div', { class: 'code-out', hidden: true }, outEl, copyButton(() => text));

  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a scanned PDF', dropHint: 'English text. Nothing is uploaded.', actionLabel: 'Make searchable',
    async onFiles(files) { outWrap.hidden = true; if (files[0]) await closePdf(await openPdf(files[0], files[0].name)); },
    validate: () => (engineOk ? null : `Download ${OCR_NAME} first with the button above (about ${OCR_MB} MB, once).`),
    async run(files, job) {
      const f = files[0];
      outWrap.hidden = true;
      const aborted = new Promise<never>((_, reject) => job.signal.addEventListener('abort', () => { void stopOcr(); reject(new JobAborted()); }, { once: true }));
      aborted.catch(() => undefined);
      const race = <T>(p: Promise<T>) => Promise.race([p, aborted]);
      job.busy('Starting OCR');
      const ocr = await race(getOcr());
      const doc = await openPdf(f, f.name);
      const pagesText: string[] = [];
      const layer: OcrPage[] = [];
      let skipped = 0, words = 0;
      try {
        const n = doc.numPages;
        for (let i = 1; i <= n; i++) {
          if (job.signal.aborted) throw new JobAborted();
          const page = await doc.getPage(i);
          const existing = (await page.getTextContent()).items.map((x) => ('str' in x ? x.str : '')).join(' ');
          if (skip.input.checked && hasText(existing)) { pagesText.push(existing.trim()); skipped++; page.cleanup(); continue; }
          job.progress((i - 1) / n, `Page ${i} of ${n}: rendering`);
          const base = page.getViewport({ scale: 1 });
          const vp = page.getViewport({ scale: ocrScale(base.width, base.height) });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
          await page.render({ canvas, viewport: vp, background: '#ffffff' } as Parameters<typeof page.render>[0]).promise;
          page.cleanup();
          onRecognize((p) => job.progress((i - 1 + p) / n, `Page ${i} of ${n}: reading text`));
          const { data } = await race(ocr.recognize(canvas, {}, { text: true, blocks: true }));
          canvas.width = canvas.height = 0;
          const pw: Word[] = [];
          for (const b of data.blocks || []) for (const para of b.paragraphs) for (const line of para.lines) {
            const bl = line.baseline as { x0: number; y0: number; x1: number; y1: number } | undefined;
            const useBl = !!bl && Number.isFinite(bl.y0) && Number.isFinite(bl.y1) && bl.x1 > bl.x0;
            for (const w of line.words) {
              if (!w.text.trim()) continue;
              const b0 = useBl ? baselineAt(bl!, w.bbox.x0) : w.bbox.y1;
              const b1 = useBl ? baselineAt(bl!, w.bbox.x1) : w.bbox.y1;
              pw.push({ t: w.text, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1, b0, b1 });
            }
          }
          words += pw.length;
          layer.push({ index: i - 1, transform: vp.transform as Matrix, words: pw });
          pagesText.push(data.text.trim());
        }
      } finally { void closePdf(doc); }
      job.busy('Writing the searchable PDF');
      const bytes = await f.arrayBuffer();
      const out = await runJob<ArrayBuffer>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
        { name: f.name, bytes, pages: layer } satisfies Input, { signal: job.signal, transfer: [bytes] });
      text = joinPages(pagesText);
      outEl.textContent = text.trim() ? text : 'No text was recognised.';
      outWrap.hidden = false;
      const pdf = makeFile(out, renameExt(f.name, 'pdf', '-searchable'), 'application/pdf');
      const txt = makeFile(text, renameExt(f.name, 'txt'), 'text/plain');
      const ocrd = layer.length;
      ctx.emitResult({ files: [pdf, txt], summary: ocrd ? `Read ${plural(words, 'word')} on ${plural(ocrd, 'page')}. The PDF now has an invisible text layer you can search and copy.` : 'Every page already had text, so nothing needed OCR.' });
      ctx.statement({
        title: 'OCR statement',
        lines: [{ label: 'File', value: f.name.slice(0, 26) }, { label: 'Pages read', value: String(ocrd) }, { label: 'Pages skipped (had text)', value: String(skipped) }, { label: 'Language', value: 'English' }],
        total: { label: 'WORDS', value: words.toLocaleString('en') },
        note: tookNote(job.elapsed()),
      });
      announce(`OCR finished. ${plural(words, 'word')} recognised.`);
    },
  });
  shell.options.append(h('div', { class: 'panel stack' }, skip,
    h('p', { class: 'muted', style: 'font-size:14px;margin:0' }, 'Pages are read at about 300 dpi. You get the same PDF with selectable, searchable text on top of the scan, plus a plain text file. Recognition is English only for now.')));
  shell.stage.after(outWrap);
}
