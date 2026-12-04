import type { ToolContext } from '../../kit/types';
import { h, segmented, copyButton, announce } from '../../kit/dom';
import { JobAborted } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { plural } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, closePdf } from '../merge-pdf/shared/pdfjs';
import { runsToLines, linesToParas, toPlain, toMarkdown, type Para, type Run } from './logic';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let fmt: 'txt' | 'md' = 'txt';
  let text = '';
  const outEl = h('pre', { class: 'out', tabindex: '0', 'aria-label': 'Extracted text' });
  const outWrap = h('div', { class: 'code-out', hidden: true }, outEl, copyButton(() => text));
  const seg = segmented('Output format', [{ value: 'txt', label: 'Plain text' }, { value: 'md', label: 'Markdown' }], fmt, (v) => { fmt = v as 'txt' | 'md'; });
  const shell = pdfShell({
    root, ctx, multiple: true, dropLabel: 'Drop PDFs', dropHint: 'One or many. Nothing is uploaded.', actionLabel: 'Extract text',
    async onFiles(_f, added) { for (const f of added) await closePdf(await openPdf(f, f.name)); },
    async run(files, job) {
      const outputs: File[] = [];
      let pagesDone = 0, chars = 0, empty = 0;
      let shown = '';
      for (const f of files) {
        const doc = await openPdf(f, f.name);
        try {
          const pages: Para[][] = [];
          for (let i = 1; i <= doc.numPages; i++) {
            if (job.signal.aborted) throw new JobAborted();
            job.progress(i / doc.numPages, `${f.name}: page ${i} of ${doc.numPages}`);
            const page = await doc.getPage(i);
            const tc = await page.getTextContent();
            const runs: Run[] = [];
            for (const it of tc.items as { str?: string; transform?: number[]; width?: number; height?: number; hasEOL?: boolean }[]) {
              if (typeof it.str !== 'string' || !it.transform) continue;
              runs.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0, h: it.height || Math.hypot(it.transform[2], it.transform[3]), eol: it.hasEOL });
            }
            page.cleanup();
            const paras = linesToParas(runsToLines(runs));
            if (!paras.length) empty++;
            pages.push(paras);
            pagesDone++;
          }
          let title = '';
          try { const md = await doc.getMetadata(); title = (md.info as { Title?: string })?.Title || ''; } catch { /* none */ }
          const body = fmt === 'md' ? toMarkdown(pages, title || undefined) : toPlain(pages);
          chars += body.trim().length;
          if (!shown) shown = body;
          outputs.push(makeFile(body, renameExt(f.name, fmt), fmt === 'md' ? 'text/markdown' : 'text/plain'));
        } finally { void closePdf(doc); }
      }
      text = shown;
      outEl.textContent = shown.length > 200_000 ? `${shown.slice(0, 200_000)}\n\n(Preview cut here. The download has everything.)` : shown;
      outWrap.hidden = false;
      const scanned = empty === pagesDone;
      ctx.emitResult({ files: outputs, summary: scanned ? 'No text found. These pages look like scans, so try OCR PDF first.' : `Extracted ${chars.toLocaleString('en')} characters from ${plural(pagesDone, 'page')}.` });
      ctx.statement({ title: 'Text statement', lines: [{ label: 'Files', value: String(files.length) }, { label: 'Pages', value: String(pagesDone) }, { label: 'Pages without text', value: String(empty) }, { label: 'Format', value: fmt === 'md' ? 'Markdown' : 'Plain text' }], total: { label: 'CHARACTERS', value: chars.toLocaleString('en') }, note: tookNote(job.elapsed()) });
      announce(scanned ? 'No text found.' : 'Text extracted.');
    },
  });
  shell.options.append(h('div', { class: 'field' }, h('span', { class: 'label' }, 'Output'), seg));
  shell.stage.after(outWrap);
}
