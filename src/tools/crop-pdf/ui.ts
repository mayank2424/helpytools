import type { ToolContext } from '../../kit/types';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { h, field, input, select } from '../../kit/dom';
import { runJob } from '../../kit/job';
import { makeFile, renameExt } from '../../kit/files';
import { plural, formatBytes } from '../../kit/format';
import { pdfShell, tookNote } from '../merge-pdf/shared/shell';
import { openPdf, pageSizes, closePdf } from '../merge-pdf/shared/pdfjs';
import { pageStage, boxId, type Stage, type StageBox } from '../merge-pdf/shared/stage';
import { parseRanges } from '../merge-pdf/shared/ranges';
import { MM } from '../merge-pdf/shared/geometry';
import { marginsFromBox, type Margins } from './logic';

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let doc: PDFDocumentProxy | null = null;
  let stage: Stage | null = null;
  let box: StageBox | null = null;
  let m: Margins = { top: 36, right: 36, bottom: 36, left: 36 };
  const ins = Object.fromEntries(SIDES.map((s) => [s, input({ type: 'number', min: '0', step: '1', inputmode: 'decimal' })])) as Record<typeof SIDES[number], HTMLInputElement>;
  const scope = select([{ value: 'all', label: 'All pages' }, { value: 'current', label: 'Only the page shown' }, { value: 'range', label: 'These pages' }], 'all');
  const rangeIn = input({ placeholder: 'For example 2-5', autocomplete: 'off', spellcheck: false });
  const rangeField = field('Pages to crop', rangeIn);
  rangeField.hidden = true;
  scope.addEventListener('change', () => { rangeField.hidden = scope.value !== 'range'; });
  const slot = h('div', { class: 'stack' });
  const mm = (pt: number) => String(Math.round((pt / MM) * 10) / 10);

  const syncInputs = () => { for (const s of SIDES) ins[s].value = mm(m[s]); };
  const syncBox = () => {
    if (!stage || !box) return;
    const sz = stage.size(stage.page());
    box.page = stage.page();
    box.x = Math.min(m.left, sz.width - 18); box.y = Math.min(m.top, sz.height - 18);
    box.w = Math.max(18, sz.width - m.left - m.right); box.h = Math.max(18, sz.height - m.top - m.bottom);
    stage.redraw();
  };
  for (const s of SIDES) ins[s].addEventListener('input', () => { const v = Number(ins[s].value); if (v >= 0) { m = { ...m, [s]: v * MM }; syncBox(); } });

  const shell = pdfShell({
    root, ctx, multiple: false, dropLabel: 'Drop a PDF to crop', actionLabel: 'Crop PDF',
    async onFiles(files) {
      stage?.destroy(); stage = null; void closePdf(doc); doc = null; slot.replaceChildren();
      if (!files[0]) return;
      doc = await openPdf(files[0], files[0].name);
      const sizes = await pageSizes(doc);
      const s0 = sizes[0];
      m = { top: s0.height * 0.06, bottom: s0.height * 0.06, left: s0.width * 0.08, right: s0.width * 0.08 };
      box = { id: boxId(), page: 1, x: 0, y: 0, w: 10, h: 10, kind: 'crop', label: 'Crop frame', fixed: true };
      stage = pageStage({
        doc, sizes,
        onChange: () => { if (!stage || !box) return; const sz = stage.size(); m = marginsFromBox(sz.width, sz.height, box); syncInputs(); },
        onPage: () => syncBox(),
      });
      stage.boxes.push(box);
      slot.append(h('p', { class: 'muted', style: 'font-size:14px' }, 'Drag the frame to move it and its corner to resize it. The shaded area is cut away.'), stage.el);
      syncInputs(); syncBox();
    },
    validate() {
      if (SIDES.some((s) => !(Number(ins[s].value) >= 0))) return 'Margins must be 0 or more millimetres.';
      if (scope.value === 'range') return parseRanges(rangeIn.value, doc?.numPages || 1).error || null;
      return null;
    },
    async run(files, job) {
      const f = files[0];
      const total = doc!.numPages;
      const pages = scope.value === 'all' ? Array.from({ length: total }, (_, i) => i + 1) : scope.value === 'current' ? [stage!.page()] : parseRanges(rangeIn.value, total, { unique: true }).pages;
      const bytes = await f.arrayBuffer();
      const out = await runJob<ArrayBuffer>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), { bytes, name: f.name, pages, margins: m },
        { signal: job.signal, onProgress: job.progress, transfer: [bytes] });
      const file = makeFile(out, renameExt(f.name, 'pdf', '-cropped'), 'application/pdf');
      ctx.emitResult({ files: [file], summary: `Cropped ${plural(pages.length, 'page')}.` });
      ctx.statement({ title: 'Crop statement', lines: [{ label: 'File', value: f.name }, ...SIDES.map((s) => ({ label: s[0].toUpperCase() + s.slice(1), value: `${mm(m[s])} mm` })), { label: 'Size', value: formatBytes(file.size) }], total: { label: 'PAGES', value: String(pages.length) }, note: tookNote(job.elapsed()) });
    },
  });
  shell.options.append(h('div', { class: 'panel stack' },
    h('div', { class: 'grid-3' }, SIDES.map((s) => field(`${s[0].toUpperCase() + s.slice(1)} margin (mm)`, ins[s])), field('Apply to', scope), rangeField)));
  shell.stage.append(slot);
}
