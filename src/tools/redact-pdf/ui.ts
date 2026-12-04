import type { ToolContext } from '../../kit/types';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h, field, input, checkbox, button, announce, progress } from '../../kit/dom';
import { runJob, isAbort } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { formatBytes, plural } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, pageSizes, closePdf } from '../merge-pdf/shared/pdfjs';
import { errText } from '../merge-pdf/shared/errors';
import { pageStage, boxId, type Stage } from '../merge-pdf/shared/stage';
import { mupdfGate, mupdfWasm, mupdfReady, MUPDF_NAME, MUPDF_MB } from '../merge-pdf/shared/mupdf';
import { hitSummary, addUnique, type Area } from './logic';
import type { Input, FindOutput, RedactOutput } from './worker';

const newWorker = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

export function mount(root: HTMLElement, ctx: ToolContext) {
  const gate = mupdfGate();
  root.append(gate.el);
  let doc: PDFDocumentProxy | null = null;
  let stage: Stage | null = null;
  let file: File | null = null;
  /** Settles once the dropped file's preview is ready, so an early Find waits for it. */
  let loading: Promise<unknown> = Promise.resolve();
  const queries: { text: string; matchCase: boolean }[] = [];
  const queryIn = input({ type: 'search', placeholder: 'A name, number or word', autocomplete: 'off', spellcheck: false });
  const matchCase = checkbox('Match case');
  const findProg = progress();
  const found = h('p', { class: 'muted', role: 'status', style: 'font-size:14px;margin:0' });
  const count = h('p', { class: 'pdfx-pager__label', style: 'margin:0' }, 'Nothing marked yet.');
  const black = checkbox('Draw black boxes where content was removed', true);
  const strip = checkbox('Also remove document metadata (title, author and so on)', true);
  const slot = h('div', { class: 'stack' });

  const areas = (): Area[] => (stage ? stage.boxes.map((b) => ({ page: b.page, x: b.x, y: b.y, w: b.w, h: b.h })) : []);
  const recount = () => {
    const n = stage?.boxes.length || 0;
    count.textContent = n ? `${plural(n, 'area')} marked on ${plural(new Set(stage!.boxes.map((b) => b.page)).size, 'page')}.` : 'Nothing marked yet.';
  };

  async function find() {
    ctx.error(null);
    const q = queryIn.value.trim();
    await loading.catch(() => undefined);
    if (!file || !stage) { ctx.error('Drop a PDF first.'); return; }
    if (!q) { ctx.error('Type the text to find.'); return; }
    if (!mupdfReady()) { ctx.error(`Download ${MUPDF_NAME} first with the button above (about ${MUPDF_MB} MB, once).`); return; }
    findBtn.disabled = true; findProg.busy(`Searching for ${q}`);
    try {
      const bytes = await file.arrayBuffer();
      const wasm = mupdfWasm();
      const r = await runJob<FindOutput>(newWorker, { op: 'find', wasm, name: file.name, bytes, query: q, matchCase: matchCase.input.checked } satisfies Input, { transfer: [wasm, bytes] });
      if (!r.hits.length) { found.textContent = `No matches for "${q}".`; announce(found.textContent); return; }
      const before = stage.boxes.length;
      const merged = addUnique(areas(), r.hits);
      for (const a of merged.slice(before)) stage.boxes.push({ id: boxId(), ...a, kind: 'redact', label: `Match for ${q} on page ${a.page}` });
      if (!queries.some((x) => x.text === q && x.matchCase === matchCase.input.checked)) queries.push({ text: q, matchCase: matchCase.input.checked });
      found.textContent = `${hitSummary(r.hits)} for "${q}" marked.${r.capped ? ' Some pages had more than 500 matches; search again after redacting to catch the rest.' : ''}`;
      stage.setPage(r.hits[0].page);
      stage.redraw(); recount();
      announce(found.textContent);
    } catch (e) {
      if (!isAbort(e)) ctx.error(errText(e));
    } finally { findBtn.disabled = false; findProg.hide(); }
  }
  const findBtn = button('Find and mark', () => void find(), 'ghost');
  queryIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void find(); } });
  const clear = button('Clear all marks', () => { if (!stage) return; stage.boxes.splice(0); queries.splice(0); stage.redraw(); recount(); found.textContent = ''; announce('All marks cleared.'); }, 'ghost', { class: 'btn--sm' });


  async function load(files: File[]) {
    stage?.destroy(); stage = null; void closePdf(doc); doc = null; slot.replaceChildren(); queries.splice(0); found.textContent = '';
    file = files[0] || null;
    if (!file) return;
    doc = await openPdf(file, file.name);
    const sizes = await pageSizes(doc);
    stage = pageStage({
      doc, sizes, drawMode: () => true,
      onDraw: (page, r) => { stage!.boxes.push({ id: boxId(), page, ...r, kind: 'redact', label: `Box on page ${page}` }); stage!.redraw(); recount(); announce('Box added.'); },
      onChange: () => recount(),
    });
    slot.append(h('p', { class: 'muted', style: 'font-size:14px;margin:0' }, 'Drag on the page to cover anything else, such as a signature or photo. Arrow keys move a selected box, Delete removes it.'), stage.el);
    recount();
  }

  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a PDF to redact', dropHint: 'Nothing is uploaded.', actionLabel: 'Redact PDF',
    onFiles(files) {
      const p = load(files);
      loading = p;
      return p;
    },
    validate() {
      if (!mupdfReady()) return `Download ${MUPDF_NAME} first with the button above (about ${MUPDF_MB} MB, once).`;
      return stage && stage.boxes.length ? null : 'Mark something to redact first: search for text or drag a box on a page.';
    },
    async run(files, job) {
      const f = files[0];
      const bytes = await f.arrayBuffer();
      const wasm = mupdfWasm();
      job.busy('Removing marked content');
      const r = await runJob<RedactOutput>(newWorker, { op: 'redact', wasm, name: f.name, bytes, areas: areas(), options: { black: black.input.checked, stripMeta: strip.input.checked, queries: [...queries] } } satisfies Input,
        { signal: job.signal, transfer: [wasm, bytes] });
      if (r.leftovers || r.stillFound.length) {
        throw new Error(`Redaction could not remove everything${r.stillFound.length ? `: "${r.stillFound.join('", "')}" can still be found` : ''}. Nothing was saved. Try covering the text with a larger box.`);
      }
      const out = makeFile(r.bytes, renameExt(f.name, 'pdf', '-redacted'), 'application/pdf');
      const checked = queries.length ? ` Checked: ${queries.map((q) => `"${q.text}"`).join(', ')} no longer appear${queries.length === 1 ? 's' : ''} in the file.` : '';
      ctx.emitResult({ files: [out], summary: `Removed content under ${plural(r.areas, 'area')} on ${plural(r.pages, 'page')}.${checked}` });
      ctx.statement({
        title: 'Redaction statement',
        lines: [
          { label: 'File', value: f.name.slice(0, 26) },
          { label: 'Pages touched', value: String(r.pages) },
          { label: 'Searches', value: queries.length ? String(queries.length) : 'none' },
          { label: 'Text left under boxes', value: '0 characters' },
          { label: 'Metadata', value: strip.input.checked ? 'removed' : 'kept' },
          { label: 'Size', value: formatBytes(out.size) },
        ],
        total: { label: 'AREAS', value: String(r.areas) },
        note: tookNote(job.elapsed()),
      });
      announce('Redacted.');
    },
  });
  shell.options.append(h('div', { class: 'panel stack' },
    h('div', { class: 'row', style: 'align-items:flex-end;flex-wrap:wrap' }, h('div', { style: 'flex:1 1 220px;min-width:0' }, field('Find text to redact', queryIn)), findBtn),
    matchCase, findProg.el, found,
    h('div', { class: 'row', style: 'justify-content:space-between;flex-wrap:wrap' }, count, clear),
    black, strip));
  shell.stage.append(slot,
    h('p', { class: 'notice', style: 'margin:0' }, 'Text, image pixels and drawings under each box are deleted from the file, not just hidden, and the result is checked before you get it. Bookmarks, comments and attachments are not searched, so check them separately.'));
  return () => { stage?.destroy(); void closePdf(doc); };
}
