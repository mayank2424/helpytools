import type { ToolContext } from '../../kit/types';
import { h, button, textarea, field, dropZone, segmented, copyButton, debounce, announce } from '../../kit/dom';
import { baseName, makeFile } from '../../kit/files';
import { downloadFile } from '../../kit/download';
import { formatBytes, plural } from '../../kit/format';
import { runJob } from '../../kit/job';
import { css } from '../diskdebt/mackit';
import { parseAny, parseXml, fromJson, toXml, toJson, kindOf, countValues, isoDate, bytesToBase64, reviveUids, PlistError, PUid, type PValue } from './logic';

const CSS = `
.pv-tree { font: 400 14px/1.7 var(--mono); background: var(--paper-2); border: 1px solid var(--rule); border-radius: 8px; padding: 10px 12px; overflow: auto; max-height: 600px; min-height: 160px; }
.pv-tree details { padding-left: 18px; }
.pv-tree > details { padding-left: 0; }
.pv-tree summary { cursor: pointer; border-radius: 4px; padding: 1px 2px; }
.pv-tree summary:hover { background: var(--card); }
.pv-leaf { padding-left: 18px; word-break: break-word; }
.pv-k { color: var(--ink); font-weight: 500; }
.pv-t { color: var(--muted); font-size: 12px; margin-left: 6px; }
.pv-v-string { color: var(--ok); }
.pv-v-integer, .pv-v-real { color: var(--amber-text); }
.pv-v-boolean { color: var(--err); }
.pv-v-date, .pv-v-data, .pv-v-uid { color: var(--ink-2); }
.pv-out { min-height: 300px; }
.pv-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; }
`;

const TREE_LIMIT = 3000;

/** PRESET keys: `view` ('tree', 'json' or 'xml', the starting output view). */
export function mount(root: HTMLElement, ctx: ToolContext) {
  let value: PValue | null = null;
  let base = 'plist';
  let view: 'tree' | 'json' | 'xml' = ctx.preset.view === 'json' || ctx.preset.view === 'xml' ? ctx.preset.view : 'tree';
  const status = h('p', { class: 'muted', 'data-status': '', role: 'status' });
  const tree = h('div', { class: 'pv-tree', role: 'region', 'aria-label': 'Property list tree', tabindex: '0' });
  const outArea = textarea({ readonly: true, rows: 18, class: 'textarea pv-out', 'aria-label': 'Converted output' });
  const paste = textarea({ rows: 8, placeholder: 'Or paste an XML property list or JSON here.' });
  const dl = button('Download', () => {
    if (!value) return;
    if (view === 'json') downloadFile(makeFile(outArea.value, `${base}.json`, 'application/json'));
    else downloadFile(makeFile(toXml(value), `${base}.plist`, 'application/x-plist'));
  }, 'ghost', { class: 'btn--sm' });
  const copy = copyButton(() => (view === 'tree' && value ? toJson(value) : outArea.value));
  const outWrap = h('div', { class: 'stack', hidden: true });
  const seg = segmented('View', [{ value: 'tree', label: 'Tree' }, { value: 'json', label: 'JSON' }, { value: 'xml', label: 'XML plist' }], view, (v) => { view = v as typeof view; paint(); });

  function show(v: PValue, desc: string, emit?: File) {
    ctx.error(null);
    value = v;
    status.textContent = `${desc}: ${plural(countValues(v), 'value')}, top level is ${article(kindOf(v))}.`;
    outWrap.hidden = false;
    paint();
    if (emit) ctx.emitResult({ files: [emit], summary: `Converted to ${emit.name.endsWith('.json') ? 'JSON' : 'an XML property list'}.` });
    announce(status.textContent);
  }

  function paint() {
    if (!value) return;
    tree.hidden = view !== 'tree';
    outArea.hidden = view === 'tree';
    dl.textContent = view === 'json' ? 'Download .json' : 'Download .plist';
    if (view === 'tree') { let budget = TREE_LIMIT; tree.replaceChildren(node(value, null, 0, () => --budget > 0)); }
    else outArea.value = view === 'json' ? toJson(value) : toXml(value);
  }

  async function openFile(f: File) {
    ctx.reset(); ctx.error(null);
    if (f.size > 50_000_000) { ctx.error(`${f.name} is ${formatBytes(f.size)}. Property lists that big are not supported here.`); return; }
    base = baseName(f.name);
    const bytes = new Uint8Array(await f.arrayBuffer());
    try {
      if (/\.json$/i.test(f.name)) {
        const v = fromJson(new TextDecoder().decode(bytes));
        show(v, `JSON from ${f.name}`, makeFile(toXml(v), `${base}.plist`, 'application/x-plist'));
        return;
      }
      let r: { value: PValue; format: 'binary' | 'xml' };
      if (bytes.length > 400_000) {
        const out = await runJob<{ value: unknown; format: 'binary' | 'xml' }>(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), bytes);
        r = { value: reviveUids(out.value), format: out.format };
      } else r = parseAny(bytes);
      show(r.value, `${r.format === 'binary' ? 'Binary' : 'XML'} property list ${f.name}`,
        r.format === 'binary' ? makeFile(toXml(r.value), `${base}-xml.plist`, 'application/x-plist') : makeFile(toJson(r.value), `${base}.json`, 'application/json'));
    } catch (e) {
      value = null; outWrap.hidden = true;
      ctx.error(`${f.name}: ${e instanceof PlistError ? e.message : `could not be read (${e instanceof Error ? e.message : String(e)}).`}`);
    }
  }

  const fromPaste = debounce(() => {
    const t = paste.value.trim();
    if (!t) return;
    ctx.reset();
    base = 'pasted';
    try {
      if (t.startsWith('{') || t.startsWith('[')) {
        if (/^\{\s*"/.test(t) || t.startsWith('[') || t === '{}') show(fromJson(t), 'JSON');
        else show(parseXml(t), 'Property list');
      } else show(parseXml(t), 'XML property list');
    } catch (e) { value = null; outWrap.hidden = true; ctx.error(e instanceof Error ? e.message : String(e)); }
  }, 300);
  paste.addEventListener('input', fromPaste);

  const drop = dropZone({
    accept: ctx.meta.accepts, label: 'Drop a .plist file (binary or XML) or JSON',
    hint: 'or click to choose. Read in your browser, never uploaded.',
    onFiles: ([f]) => openFile(f),
    onReject: (bad) => ctx.error(`${bad[0].name} is not a property list. Choose a .plist, .xml or .json file.`),
  });

  outWrap.append(h('div', { class: 'pv-head' }, seg, h('div', { class: 'row' }, copy, dl)), tree, outArea);
  root.append(css('plist-viewer', CSS), drop, field('Paste XML or JSON', paste), status, outWrap);
  if (ctx.initialFiles[0]) openFile(ctx.initialFiles[0]);
}

function article(k: string) { return /^[aeiou]/.test(k) ? `an ${k}` : `a ${k}`; }

function leafText(v: PValue): string {
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'bigint') return v.toString();
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return String(v);
  if (v instanceof Date) return isoDate(v);
  if (v instanceof Uint8Array) { const b = bytesToBase64(v.subarray(0, 48)); return `${formatBytes(v.length)}: ${b}${v.length > 48 ? '…' : ''}`; }
  if (v instanceof PUid) return `UID ${v.value}`;
  return '';
}

function node(v: PValue, key: string | null, depth: number, more: () => boolean): HTMLElement {
  const k = kindOf(v);
  const label = key === null ? h('span', { class: 'pv-k' }, 'Root') : h('span', { class: 'pv-k' }, key);
  if (k === 'dict' || k === 'array') {
    const entries: [string, PValue][] = k === 'dict' ? [...(v as Map<string, PValue>)] : (v as PValue[]).map((x, i) => [`${i}`, x]);
    const d = h('details', { open: depth < 2 }, h('summary', null, label, h('span', { class: 'pv-t' }, `${k} · ${plural(entries.length, k === 'dict' ? 'key' : 'item')}`)));
    for (const [ck, cv] of entries) {
      if (!more()) { d.append(h('p', { class: 'pv-leaf muted' }, 'More values not shown here; see the JSON or XML view.')); break; }
      d.append(node(cv, ck, depth + 1, more));
    }
    return d;
  }
  return h('div', { class: 'pv-leaf' }, label, ': ', h('span', { class: `pv-v-${k}` }, leafText(v)), h('span', { class: 'pv-t' }, k));
}
