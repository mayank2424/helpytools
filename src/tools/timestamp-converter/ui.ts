import type { ToolContext } from '../../kit/types';
import { h, button, select, input, field, debounce, announce } from '../../kit/dom';
import { css, valueRow } from '../json-formatter/devkit';
import { toMs, formatIn, isoUtc, isoLocal, relative, parseDate, UNIT_LABEL, type Unit } from './logic';

const CSS = `
.ts-rows { display: grid; gap: 14px; }
.ts-rows output { word-break: normal; overflow-wrap: anywhere; }
.ts-now { font: 400 13px/1.4 var(--mono); color: var(--muted); }
.ts-now b { color: var(--ink); font-weight: 600; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'your time zone';
  let unit: Unit = 'auto';
  let assume: 'local' | 'utc' = 'local';

  // Timestamp to date
  const tsIn = input({ inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false', placeholder: '1767225600', class: 'input dv-mono' });
  const unitSel = select([{ value: 'auto', label: 'Detect for me' }, ...Object.entries(UNIT_LABEL).map(([value, label]) => ({ value, label }))], unit, (v) => { unit = v as Unit; runTs(); });
  const rows = {
    local: valueRow(`Local (${zone})`), utc: valueRow('UTC'), iso: valueRow('ISO 8601 (UTC)'), isoL: valueRow('ISO 8601 (local offset)'),
    rfc: valueRow('RFC 2822'), rel: valueRow('Relative'), s: valueRow('Unix seconds'), ms: valueRow('Unix milliseconds'),
  };
  const detected = h('p', { class: 'muted dv-small' });
  const tsOut = h('div', { class: 'ts-rows', hidden: true }, detected, ...Object.values(rows).map((r) => r.el));
  const tsEmpty = h('p', { class: 'dv-empty' }, 'Paste a timestamp to see the date.');

  // Date to timestamp
  const dIn = input({ autocomplete: 'off', spellcheck: 'false', placeholder: '2026-01-01 12:00', class: 'input dv-mono' });
  const assumeSel = select([{ value: 'local', label: `My time zone (${zone})` }, { value: 'utc', label: 'UTC' }], assume, (v) => { assume = v as 'local' | 'utc'; runDate(); });
  const dRows = { s: valueRow('Unix seconds'), ms: valueRow('Unix milliseconds'), iso: valueRow('ISO 8601 (UTC)'), local: valueRow(`Local (${zone})`) };
  const dOut = h('div', { class: 'ts-rows', hidden: true }, ...Object.values(dRows).map((r) => r.el));

  const nowEl = h('b');
  const tick = () => { nowEl.textContent = String(Math.floor(Date.now() / 1000)); };
  tick();
  const timer = setInterval(tick, 1000);

  const nowBtn = button('Now', () => { tsIn.value = String(Math.floor(Date.now() / 1000)); runTs(); }, 'ghost', { class: 'btn--sm' });
  const exBtn = button('Try an example', () => { tsIn.value = '1767225600'; unit = 'auto'; unitSel.value = 'auto'; dIn.value = '2026-07-04 18:30'; runTs(); runDate(); }, 'ghost', { class: 'btn--sm' });
  const dNow = button('Now', () => { const d = new Date(); dIn.value = isoLocal(d.getTime(), -d.getTimezoneOffset()).slice(0, 19).replace('T', ' '); assume = 'local'; assumeSel.value = 'local'; runDate(); }, 'ghost', { class: 'btn--sm' });

  root.append(
    css('timestamp-converter', CSS),
    h('p', { class: 'ts-now' }, 'Current Unix time: ', nowEl),
    h('div', { class: 'split' },
      h('section', { class: 'panel stack', 'aria-labelledby': 'ts-h1' },
        h('h2', { id: 'ts-h1', style: 'font-size:18px' }, 'Timestamp to date'),
        h('div', { class: 'toolbar' }, h('div', { style: 'flex:1 1 200px;min-width:0' }, field('Unix timestamp', tsIn)), field('Unit', unitSel)),
        h('div', { class: 'row' }, exBtn, nowBtn),
        tsEmpty, tsOut),
      h('section', { class: 'panel stack', 'aria-labelledby': 'ts-h2' },
        h('h2', { id: 'ts-h2', style: 'font-size:18px' }, 'Date to timestamp'),
        h('div', { class: 'toolbar', style: 'align-items:flex-start' }, h('div', { style: 'flex:1 1 200px;min-width:0' }, field('Date and time', dIn, 'For example 2026-01-01 12:00, or ISO 8601 with a zone.')), field('Dates without a zone are in', assumeSel)),
        h('div', { class: 'row' }, dNow),
        dOut)),
  );

  let tsErr = false, dErr = false;
  const showErr = (msg: string | null, which: 'ts' | 'd') => {
    if (which === 'ts') tsErr = !!msg; else dErr = !!msg;
    if (msg) ctx.error(msg); else if (!tsErr && !dErr) ctx.error(null);
  };

  function runTs() {
    const v = tsIn.value;
    if (!v.trim()) { tsOut.hidden = true; tsEmpty.hidden = false; showErr(null, 'ts'); return; }
    try {
      const { ms, unit: u } = toMs(v, unit);
      const off = -new Date(Math.floor(ms)).getTimezoneOffset();
      detected.textContent = `Read as ${UNIT_LABEL[u]}.`;
      rows.local.set(formatIn(ms));
      rows.utc.set(formatIn(ms, 'UTC'));
      rows.iso.set(isoUtc(ms));
      rows.isoL.set(isoLocal(ms, off));
      rows.rfc.set(new Date(Math.floor(ms)).toUTCString());
      rows.rel.set(relative(ms, Date.now()));
      rows.s.set(String(Math.floor(ms / 1000)));
      rows.ms.set(String(Math.floor(ms)));
      tsOut.hidden = false; tsEmpty.hidden = true;
      showErr(null, 'ts');
      announce(`${isoUtc(ms)}`);
    } catch (e) {
      tsOut.hidden = true; tsEmpty.hidden = false;
      showErr(e instanceof Error ? e.message : String(e), 'ts');
    }
  }
  function runDate() {
    const v = dIn.value;
    if (!v.trim()) { dOut.hidden = true; showErr(null, 'd'); return; }
    try {
      const ms = parseDate(v, assume);
      dRows.s.set(String(Math.floor(ms / 1000)));
      dRows.ms.set(String(ms));
      dRows.iso.set(isoUtc(ms));
      dRows.local.set(formatIn(ms));
      dOut.hidden = false;
      showErr(null, 'd');
    } catch (e) {
      dOut.hidden = true;
      showErr(e instanceof Error ? e.message : String(e), 'd');
    }
  }
  const sTs = debounce(runTs, 120), sD = debounce(runDate, 150);
  tsIn.addEventListener('input', sTs);
  dIn.addEventListener('input', sD);
  return () => clearInterval(timer);
}
