import { expose } from '../../kit/worker-side';
import { loadPdf, newPdf, savePdf, outBuffer, pdfLib, pageBox } from '../merge-pdf/shared/load';
import { PAPER, fitInto, rotatedOrigin, visualSize } from '../merge-pdf/shared/geometry';
import { sheetPlan, type Layout } from './logic';

interface Input { bytes: ArrayBuffer; name: string; layout: Layout; paper: 'same' | 'a4' | 'letter'; borders: boolean; margin: number }

expose<Input, ArrayBuffer>(async (input, progress) => {
  const { degrees, rgb } = await pdfLib();
  const src = await loadPdf(input.bytes, input.name);
  const out = await newPdf();
  const pages = src.getPages();
  const infos = pages.map((p) => pageBox(p));
  const [fw, fh] = visualSize(infos[0].box.width, infos[0].box.height, infos[0].rot);
  const plan = sheetPlan(input.layout, pages.length, fw > fh);
  const embedded = await out.embedPages(pages, infos.map(({ box }) => ({ left: box.x, bottom: box.y, right: box.x + box.width, top: box.y + box.height })));
  // Sheet size: the chosen paper, or the first page's own size ("same"), turned to the plan's orientation.
  let [sw, sh] = input.paper === 'same' ? [fw, fh] : PAPER[input.paper];
  [sw, sh] = plan.landscape ? [Math.max(sw, sh), Math.min(sw, sh)] : [Math.min(sw, sh), Math.max(sw, sh)];
  const m = input.margin;
  const cellW = (sw - 2 * m) / plan.cols, cellH = (sh - 2 * m) / plan.rows;
  const gap = input.margin > 0 ? Math.min(8, m / 2) : 0;
  plan.sheets.forEach((sheet, si) => {
    const page = out.addPage([sw, sh]);
    sheet.cells.forEach((n, ci) => {
      const col = ci % plan.cols, row = Math.floor(ci / plan.cols);
      const cx = m + col * cellW + gap / 2, cy = sh - m - (row + 1) * cellH + gap / 2;
      const cw = cellW - gap, ch = cellH - gap;
      if (n <= 0) return;
      const { box, rot } = infos[n - 1];
      const [vw, vh] = visualSize(box.width, box.height, rot);
      const f = fitInto(vw, vh, cw, ch);
      const [ox, oy] = rotatedOrigin(rot, box.width, box.height, f.scale);
      page.drawPage(embedded[n - 1], { x: cx + f.dx + ox, y: cy + f.dy + oy, xScale: f.scale, yScale: f.scale, rotate: degrees(-rot) });
      if (input.borders) page.drawRectangle({ x: cx + f.dx, y: cy + f.dy, width: vw * f.scale, height: vh * f.scale, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.5 });
    });
    if (si % 10 === 0) progress(si / plan.sheets.length * 0.9, `Sheet ${si + 1} of ${plan.sheets.length}`);
  });
  return outBuffer(await savePdf(out));
}, (b) => [b]);
