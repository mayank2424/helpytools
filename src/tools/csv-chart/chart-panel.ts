/** The chart controls and preview, shared by the CSV chart maker and CSV studio. */
import { h, field, select, button, input, debounce } from '../../kit/dom';
import { makeFile } from '../../kit/files';
import { profile } from '../csv-studio/logic';
import { series, chartSvg, type Agg, type ChartType } from './logic';

export const chartCss = `
.cx { display: grid; gap: 14px; }
.cx__opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 12px; }
.cx__stage { border: 1px solid var(--line); border-radius: 18px; overflow: hidden; background: #FFFCF6; }
.cx__stage svg { display: block; width: 100%; height: auto; }
`;

export interface ChartPanel { el: HTMLElement; setRows(rows: string[][], name?: string): void }

export function chartPanel(emit: (files: File[], summary: string) => void): ChartPanel {
  let rows: string[][] = [], name = 'chart', svg = '';
  const label = select([], undefined, () => draw());
  const value = select([], undefined, () => draw());
  const agg = select([{ value: 'sum', label: 'Total' }, { value: 'average', label: 'Average' }, { value: 'count', label: 'Count rows' }], 'sum', () => draw());
  const type = select([{ value: 'bar', label: 'Bar chart' }, { value: 'line', label: 'Line chart' }, { value: 'pie', label: 'Pie chart' }], 'bar', () => draw());
  const sort = select([{ value: 'none', label: 'As in the file' }, { value: 'value', label: 'Largest first' }, { value: 'label', label: 'Label, A to Z' }], 'none', () => draw());
  const title = input({ type: 'text', placeholder: 'Optional', maxlength: '80' });
  const stage = h('div', { class: 'cx__stage', 'data-chart': '' });
  const valueField = field('Number column', value);
  [label, value, agg, type, sort].forEach((s, i) => s.setAttribute('data-chart-opt', ['label', 'value', 'agg', 'type', 'sort'][i]));

  function draw() {
    if (rows.length < 2) { stage.replaceChildren(); return; }
    valueField.hidden = agg.value === 'count';
    const s = series(rows, Number(label.value), Number(value.value), agg.value as Agg, { sort: sort.value as 'none' | 'value' | 'label' });
    svg = chartSvg(s, type.value as ChartType, title.value.trim());
    stage.innerHTML = svg;
  }
  title.addEventListener('input', debounce(draw, 150));

  async function png(): Promise<File> {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('Could not draw the chart.')); img.src = url; });
      const c = document.createElement('canvas'); c.width = 1760; c.height = 1000;
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the picture.'))), 'image/png'));
      return makeFile(blob, `${name}-chart.png`, 'image/png');
    } finally { URL.revokeObjectURL(url); }
  }
  const el = h('div', { class: 'cx' },
    h('div', { class: 'cx__opts' }, field('Chart type', type), field('Labels from', label), field('Measure', agg), valueField, field('Order', sort), field('Title', title)),
    stage,
    h('div', { class: 'row' },
      button('Download PNG', async () => { if (svg) emit([await png()], 'Chart saved as a PNG.'); }, '', { class: 'btn--sm' }),
      button('Download SVG', () => { if (svg) emit([makeFile(svg, `${name}-chart.svg`, 'image/svg+xml')], 'Chart saved as an SVG.'); }, 'ghost', { class: 'btn--sm' })));

  return {
    el,
    setRows(next, file) {
      const fresh = !rows.length || next[0].join('\u0001') !== rows[0].join('\u0001');
      rows = next; if (file) name = file;
      if (rows.length < 2) { draw(); return; }
      if (fresh) {
        const opts = rows[0].map((c, i) => ({ value: String(i), label: c || `Column ${i + 1}` }));
        for (const s of [label, value]) s.replaceChildren(...opts.map((o) => h('option', { value: o.value }, o.label)));
        const p = profile(rows);
        const numeric = p.findIndex((c) => c.numeric && c.unique > 1);
        const text = p.findIndex((c, i) => !c.numeric && c.unique > 1 && c.unique <= Math.max(2, rows.length - 1) && i !== numeric);
        label.value = String(text >= 0 ? text : 0);
        value.value = String(numeric >= 0 ? numeric : Math.min(1, rows[0].length - 1));
        agg.value = numeric >= 0 ? 'sum' : 'count';
      }
      draw();
    },
  };
}
