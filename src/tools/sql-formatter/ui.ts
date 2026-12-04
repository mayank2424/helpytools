import type { ToolContext } from '../../kit/types';
import { h, select, field, debounce } from '../../kit/dom';
import { baseName } from '../../kit/files';
import { css, textInput, textOutput, loadTextFile } from '../json-formatter/devkit';
import { formatSql, friendlySqlError, DIALECTS, type KeywordCase, type SqlIndent } from './logic';

const EXAMPLE = `select o.id, o.placed_at, c.name as customer, sum(i.qty * i.price) as total from orders o join customers c on c.id = o.customer_id left join order_items i on i.order_id = o.id where o.placed_at >= '2026-01-01' and o.status in ('paid', 'shipped') group by o.id, o.placed_at, c.name having sum(i.qty * i.price) > 100 order by total desc limit 20;`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  let dialect = 'postgresql';
  let keywordCase: KeywordCase = 'upper';
  let indent: SqlIndent = '2';
  let fileBase = 'query';
  let seq = 0;
  const onError = (m: string) => ctx.error(m);

  const input = textInput('SQL input', {
    placeholder: 'Paste a SQL query here, or press Try an example.', rows: 14, example: () => EXAMPLE,
    onInput: () => schedule(),
    openFile: { accept: ['.sql', 'application/sql', '.txt', 'text/plain'], onError, onFile: (f) => { fileBase = baseName(f.name); } },
  });
  const out = textOutput('Formatted SQL', { rows: 14, filename: () => `${fileBase}.formatted.sql`, mime: 'application/sql', placeholder: 'Formatted SQL appears here.' });

  const dSel = select(DIALECTS, dialect, (v) => { dialect = v; run(); });
  const kSel = select([{ value: 'upper', label: 'UPPER' }, { value: 'lower', label: 'lower' }, { value: 'preserve', label: 'Keep as written' }], keywordCase, (v) => { keywordCase = v as KeywordCase; run(); });
  const iSel = select([{ value: '2', label: '2 spaces' }, { value: '4', label: '4 spaces' }, { value: 'tab', label: 'Tabs' }], indent, (v) => { indent = v as SqlIndent; run(); });

  root.append(
    css('sql-formatter'),
    h('div', { class: 'toolbar' }, field('Dialect', dSel), field('Keywords', kSel), field('Indent', iSel)),
    h('div', { class: 'split' }, input.el, out.el),
  );

  const schedule = debounce(() => run(), 200);
  async function run() {
    const my = ++seq;
    const text = input.area.value;
    if (!text.trim()) { out.set(''); ctx.error(null); return; }
    try {
      const res = await formatSql(text, { dialect, keywordCase, indent });
      if (my !== seq) return;
      out.set(res); ctx.error(null);
    } catch (e) {
      if (my !== seq) return;
      out.set('');
      ctx.error(friendlySqlError(e instanceof Error ? e.message : String(e)));
    }
  }

  const first = ctx.initialFiles[0];
  if (first) { fileBase = baseName(first.name); loadTextFile(first, (v) => { input.area.value = v; run(); }, onError); }
}
