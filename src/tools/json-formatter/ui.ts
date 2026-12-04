import type { ToolContext } from '../../kit/types';
import { h, button, select, checkbox, segmented, field, debounce, announce } from '../../kit/dom';
import { baseName } from '../../kit/files';
import { formatBytes, plural } from '../../kit/format';
import { runJob } from '../../kit/job';
import { css, textInput, textOutput, loadTextFile } from './devkit';
import { processJson, codeFrame, keyOf, type Indent, type JNode, type ProcessResult } from './logic';

const EXAMPLE = `{"order":{"id":12345678901234567890,"placed":"2026-11-30T09:14:00Z","paid":true,"customer":{"name":"Asha Rao","email":"asha@example.com"},"items":[{"sku":"MUG-01","qty":2,"price":12.5},{"sku":"TEA-200","qty":1,"price":8.75}],"coupon":null,"notes":"Meet at the caf\\u00e9"}}`;

const WORKER_OVER = 200_000;

const CSS = `
.jf-status { display: flex; flex-wrap: wrap; gap: 6px 16px; font: 400 13px/1.4 var(--mono); color: var(--muted); }
.jf-status b { color: var(--ok); font-weight: 600; }
.jf-frame { color: var(--err); }
.jf-tree { font: 400 14px/1.7 var(--mono); background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; padding: 10px 12px; overflow: auto; max-height: 560px; min-height: 180px; }
.jf-tree details { padding-left: 18px; }
.jf-tree > details { padding-left: 0; }
.jf-tree summary { cursor: pointer; margin-left: -16px; padding-left: 2px; border-radius: 4px; }
.jf-tree > details > summary { margin-left: 0; }
.jf-tree summary:hover { background: var(--card); }
.jf-leaf { padding-left: 18px; white-space: pre-wrap; word-break: break-word; }
.jf-k { color: var(--ink); }
.jf-s { color: var(--ok); }
.jf-n { color: var(--amber-text); }
.jf-b, .jf-z { color: var(--err); }
.jf-meta { color: var(--muted); }
`;

/** PRESET keys: `view` (formatted, minified or tree), `sortKeys` (boolean, sort keys A to Z). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let view: 'formatted' | 'minified' | 'tree' = ['formatted', 'minified', 'tree'].includes(ctx.preset.view as string) ? (ctx.preset.view as 'formatted' | 'minified' | 'tree') : 'formatted';
  let indent: Indent = '2';
  let sortKeys = ctx.preset.sortKeys === true;
  let fileBase = 'formatted';
  let last: ProcessResult | null = null;
  let seq = 0;

  const onError = (msg: string) => ctx.error(msg);
  const input = textInput('JSON input', {
    placeholder: 'Paste JSON here, drop a .json file on this box, or press Try an example.',
    rows: 16,
    example: () => EXAMPLE,
    onInput: () => schedule(),
    openFile: { accept: ['.json', '.geojson', 'application/json', '.txt', 'text/plain'], onError, onFile: (f) => { fileBase = baseName(f.name); } },
  });
  input.area.setAttribute('aria-describedby', 'jf-status');
  const out = textOutput('Formatted JSON', { rows: 16, filename: () => `${fileBase}${view === 'minified' ? '.min' : ''}.json`, mime: 'application/json', placeholder: 'Formatted JSON appears here.' });
  const tree = h('section', { class: 'jf-tree', 'aria-label': 'JSON tree', hidden: true });
  const builders = new WeakMap<HTMLDetailsElement, () => void>();
  const treeTools = h('div', { class: 'row', hidden: true },
    button('Expand all', () => expandAll(true), 'ghost', { class: 'btn--sm' }),
    button('Collapse all', () => expandAll(false), 'ghost', { class: 'btn--sm' }));
  const status = h('div', { class: 'jf-status', id: 'jf-status' }, h('span', null, 'Waiting for JSON.'));
  const frame = h('pre', { class: 'dv-pre jf-frame', hidden: true, 'aria-label': 'Where the error is' });
  frame.setAttribute('role', 'region');
  frame.tabIndex = 0;

  const viewSeg = segmented('View', [
    { value: 'formatted', label: 'Formatted' }, { value: 'minified', label: 'Minified' }, { value: 'tree', label: 'Tree' },
  ], view, (v) => { view = v as typeof view; paint(); });
  const indentSel = select([{ value: '2', label: '2 spaces' }, { value: '4', label: '4 spaces' }, { value: 'tab', label: 'Tabs' }], indent, (v) => { indent = v as Indent; run(); });
  const sortBox = checkbox('Sort keys A to Z', sortKeys, (v) => { sortKeys = v; run(); });

  const outCol = h('div', { class: 'stack' }, out.el, treeTools, tree);
  root.append(
    css('json-formatter', CSS),
    h('div', { class: 'toolbar' },
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'View'), viewSeg),
      field('Indent', indentSel),
      sortBox),
    h('div', { class: 'split' }, input.el, outCol),
    status, frame,
  );

  function paint() {
    const ok = last?.ok === true;
    const isTree = view === 'tree';
    out.el.hidden = isTree;
    tree.hidden = !isTree;
    treeTools.hidden = !isTree || !ok;
    (out.el.querySelector('label') as HTMLLabelElement).textContent = view === 'minified' ? 'Minified JSON' : 'Formatted JSON';
    if (!last || !last.ok) { out.set(''); tree.replaceChildren(h('p', { class: 'dv-empty' }, last ? 'Fix the error to see the tree.' : 'The tree appears here.')); return; }
    out.set(view === 'minified' ? last.minified : last.formatted);
    if (isTree) renderTree(last.ast);
  }

  const schedule = debounce(() => run(), 150);

  async function run() {
    const text = input.area.value;
    const my = ++seq;
    if (!text.trim()) {
      last = null; ctx.error(null); frame.hidden = true;
      status.replaceChildren(h('span', null, 'Waiting for JSON.'));
      paint(); return;
    }
    let r: ProcessResult;
    if (text.length > WORKER_OVER) {
      status.replaceChildren(h('span', null, `Checking ${formatBytes(text.length)} of JSON`));
      try {
        r = await runJob<ProcessResult>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), { text, indent, sortKeys });
      } catch (e) {
        if (my !== seq) return;
        ctx.error(`Could not process this JSON: ${e instanceof Error ? e.message : String(e)}`);
        return;
      }
    } else r = processJson({ text, indent, sortKeys });
    if (my !== seq) return;
    last = r;
    if (r.ok) {
      ctx.error(null); frame.hidden = true;
      const s = r.stats;
      status.replaceChildren(h('b', null, 'Valid JSON'), h('span', null, plural(s.keys, 'key')), h('span', null, plural(s.objects, 'object')), h('span', null, plural(s.arrays, 'array')), h('span', null, `depth ${s.depth}`), h('span', null, `minified ${formatBytes(new TextEncoder().encode(r.minified).length)}`));
      announce('Valid JSON');
    } else {
      ctx.error(`Invalid JSON at line ${r.line}, column ${r.column}: ${r.message}`);
      status.replaceChildren(h('span', null, `Error at line ${r.line}, column ${r.column}`));
      frame.textContent = codeFrame(text, r.line, r.column);
      frame.hidden = false;
    }
    paint();
  }

  // Tree view: native <details>, children built on first open so big documents stay fast.
  function renderTree(ast: JNode) {
    tree.replaceChildren(node('root', ast, true));
  }
  function leaf(label: string | null, nd: JNode): HTMLElement {
    const k = label === null ? null : h('span', { class: 'jf-k' }, `${label}: `);
    let v: HTMLElement;
    switch (nd.t) {
      case 's': v = h('span', { class: 'jf-s' }, nd.raw); break;
      case 'n': v = h('span', { class: 'jf-n' }, nd.raw); break;
      case 'b': v = h('span', { class: 'jf-b' }, String(nd.v)); break;
      default: v = h('span', { class: 'jf-z' }, 'null');
    }
    return h('div', { class: 'jf-leaf' }, k, v);
  }
  function node(label: string, nd: JNode, open = false): HTMLElement {
    if (nd.t !== 'o' && nd.t !== 'a') return leaf(label, nd);
    const count = nd.v.length;
    const meta = nd.t === 'o' ? `{${count}}` : `[${count}]`;
    const d = h('details', null, h('summary', null, h('span', { class: 'jf-k' }, `${label} `), h('span', { class: 'jf-meta' }, meta))) as HTMLDetailsElement;
    let built = false;
    const build = () => {
      if (built) return; built = true;
      const group = h('div');
      const limit = 5000;
      nd.v.slice(0, limit).forEach((c, j) => {
        const name = nd.t === 'o' ? keyOf(nd.k[j]) : String(j);
        group.append(c.t === 'o' || c.t === 'a' ? node(name, c) : leaf(name, c));
      });
      if (count > limit) group.append(h('p', { class: 'jf-meta jf-leaf' }, `and ${count - limit} more items (use the formatted view to see all)`));
      d.append(group);
    };
    builders.set(d, build);
    d.addEventListener('toggle', () => { if (d.open) build(); });
    if (open) { d.open = true; build(); }
    return d;
  }
  function expandAll(on: boolean) {
    let budget = 3000;
    const walk = (scope: ParentNode) => {
      for (const d of Array.from(scope.querySelectorAll(':scope > details, :scope > div > details')) as HTMLDetailsElement[]) {
        if (budget-- <= 0) return;
        builders.get(d)?.();
        d.open = true;
        walk(d);
      }
    };
    if (on) walk(tree);
    else tree.querySelectorAll('details').forEach((d, j) => { if (j > 0) (d as HTMLDetailsElement).open = false; });
  }

  // Files handed over from the tray or a chain.
  const first = ctx.initialFiles[0];
  if (first) {
    fileBase = baseName(first.name);
    loadTextFile(first, (v) => { input.area.value = v; run(); }, onError);
  }
  paint();
}
