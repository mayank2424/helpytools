import type { ToolContext } from '../../kit/types';
import { h, button, dropZone, announce } from '../../kit/dom';
import { readText, baseName } from '../../kit/files';
import { parseCsv, detectDelimiter, normalize } from '../csv-editor/logic';
import { chartPanel, chartCss } from './chart-panel';

const SAMPLE = 'month,region,sales,orders\nJan,North,4200,31\nJan,South,3100,24\nFeb,North,4800,36\nFeb,South,2900,22\nMar,North,5300,41\nMar,South,3600,27\nApr,North,6100,45\nApr,South,4000,30\n';

export function mount(root: HTMLElement, ctx: ToolContext) {
  const panel = chartPanel((files, summary) => ctx.emitResult({ files, summary }));
  const work = h('div', { class: 'panel', hidden: true }, panel.el);
  function load(text: string, file: string) {
    const rows = normalize(parseCsv(text, detectDelimiter(text)));
    if (rows.length < 2) { ctx.error('That file needs a header row and at least one row of data.'); return; }
    ctx.error(null); ctx.reset();
    work.hidden = false;
    panel.setRows(rows, baseName(file) || 'chart');
    announce(`Opened ${file}. Chart drawn.`);
  }
  root.append(h('style', null, chartCss),
    dropZone({ accept: ctx.meta.accepts, label: 'Drop a CSV or TSV file to chart', onFiles: async ([f]) => load(await readText(f), f.name), onReject: (bad) => ctx.error(`${bad[0].name} is not a CSV or TSV file.`) }),
    h('div', { class: 'row' }, button('Load a sample', () => load(SAMPLE, 'sales.csv'), 'ghost', { class: 'btn--sm', 'data-chart-sample': '' })), work);
  const first = ctx.initialFiles[0];
  if (first) void readText(first).then((t) => load(t, first.name));
}
