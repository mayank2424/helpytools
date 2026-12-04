import type { ToolContext } from '../../kit/types';
import { h, dropZone, progress, announce } from '../../kit/dom';
import { formatBytes } from '../../kit/format';
import { runJob } from '../../kit/job';
import type { Report } from './logic';

const CSS = `
.fpc-head { font: 600 18px/1.35 var(--sans); margin: 0; overflow-wrap: anywhere; }
.fpc-group { display: flex; flex-direction: column; gap: 8px; }
.fpc-risk { font: 600 11px/1 var(--mono); text-transform: uppercase; letter-spacing: 0.05em; padding: 4px 6px; border-radius: 4px; border: 1px solid var(--rule-strong); white-space: nowrap; }
.fpc-risk[data-r='high'] { color: var(--err); border-color: var(--err); }
.fpc-risk[data-r='medium'] { color: var(--amber-text); border-color: var(--amber); }
.fpc-val { overflow-wrap: anywhere; }
`;

const RISK = { high: 'Personal', medium: 'Revealing', low: 'Technical' } as const;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const prog = progress();
  const out = h('div', { class: 'stack' });
  const drop = dropZone({ label: 'Drop a file to check', hint: 'Photos, PDFs, Office files, audio and video. Nothing is uploaded.', onFiles: ([f]) => check(f) });

  async function check(f: File) {
    ctx.error(null); out.replaceChildren();
    prog.busy(`Reading ${f.name}`);
    let r: Report;
    try {
      r = await runJob<Report>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), f);
    } catch (e) {
      ctx.error(e instanceof Error ? e.message : String(e)); return;
    } finally { prog.hide(); }
    const high = r.groups.reduce((n, g) => n + g.items.filter((i) => i.risk === 'high').length, 0);
    const total = r.groups.reduce((n, g) => n + g.items.length, 0);
    const verdict = r.kind === 'unknown' ? 'Not a file type this tool reads.'
      : !total ? 'No embedded personal details found.'
        : high ? `${high} personal ${high === 1 ? 'detail' : 'details'} and ${total - high} other ${total - high === 1 ? 'field' : 'fields'} found.`
          : `${total} ${total === 1 ? 'field' : 'fields'} found, none clearly personal.`;
    out.replaceChildren(...[
      h('p', { class: 'fpc-head', id: 'fpc-verdict' }, verdict),
      h('p', { class: 'muted' }, `${f.name}: ${r.format}, ${formatBytes(f.size)}.`),
      ...r.groups.map((g) => h('section', { class: 'fpc-group' }, h('h3', { class: 'label' }, g.title),
        h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Field'), h('th', { scope: 'col' }, 'Value'), h('th', { scope: 'col' }, 'Kind'))),
          h('tbody', null, g.items.map((i) => h('tr', null, h('td', null, i.label), h('td', { class: 'fpc-val' }, i.value),
            h('td', null, h('span', { class: 'fpc-risk', dataset: { r: i.risk } }, RISK[i.risk]))))))))),
      ...r.notes.map((n) => h('p', { class: 'notice' }, n)),
      r.cleaner && total ? h('p', null, h('a', { class: 'btn', href: `/${r.cleaner.slug}` }, r.cleaner.label)) : null,

    ].filter((x): x is HTMLElement => !!x));
    announce(verdict);
  }

  root.append(h('style', null, CSS), drop, prog.el, out);
  if (ctx.initialFiles[0]) check(ctx.initialFiles[0]);
}
