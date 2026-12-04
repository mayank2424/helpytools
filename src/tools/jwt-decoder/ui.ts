import type { ToolContext } from '../../kit/types';
import { h, debounce, announce } from '../../kit/dom';
import { css, textInput, textOutput, valueRow } from '../json-formatter/devkit';
import { decodeJwt } from './logic';

const EXAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzQ4MjEiLCJuYW1lIjoiQXNoYSBSYW8iLCJlbWFpbCI6ImFzaGFAZXhhbXBsZS5jb20iLCJyb2xlcyI6WyJhZG1pbiIsImVkaXRvciJdLCJpc3MiOiJodHRwczovL2F1dGguZXhhbXBsZS5jb20iLCJhdWQiOiJmbnJvdy1kZW1vIiwiaWF0IjoxNzY0NjMzNjAwLCJuYmYiOjE3NjQ2MzM2MDAsImV4cCI6NDEwMjQ0NDgwMH0.aJKCEDU19lJKkyVBE2mTK7IYCdJpRdhn9lLNkyGc5uI';

const CSS = `
.jw-status { font-weight: 600; }
.jw-claims td:first-child { font-family: var(--mono); white-space: nowrap; }
.jw-claims td { word-break: break-word; }
.jw-claims .muted { font-size: 13px; }
`;

export function mount(root: HTMLElement, ctx: ToolContext) {
  const src = textInput('Token', { rows: 6, placeholder: 'Paste a JWT here (eyJ...), or press Try an example.', example: () => EXAMPLE, onInput: () => schedule() });
  const status = h('p', { class: 'notice jw-status', role: 'status', hidden: true });
  const warn = h('p', { class: 'notice' }, 'This tool decodes only. It does not check the signature, so it cannot tell you whether a token is genuine.');
  const header = textOutput('Header', { rows: 5, filename: () => 'jwt-header.json', mime: 'application/json', placeholder: 'The decoded header appears here.' });
  const payload = textOutput('Payload', { rows: 12, filename: () => 'jwt-payload.json', mime: 'application/json', placeholder: 'The decoded payload appears here.' });
  const sig = valueRow('Signature (base64url, not verified)');
  const tbody = h('tbody');
  const claims = h('div', { class: 'stack', hidden: true },
    h('h2', { style: 'font-size:18px' }, 'Claims'),
    h('div', { class: 'table-wrap' }, h('table', { class: 'table jw-claims' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Claim'), h('th', { scope: 'col' }, 'Value'), h('th', { scope: 'col' }, 'Meaning'))), tbody)));

  root.append(
    css('jwt-decoder', CSS),
    src.el, warn, status,
    h('div', { class: 'split' }, header.el, payload.el),
    claims, h('div', { class: 'panel', hidden: true }, sig.el),
  );
  const sigPanel = sig.el.parentElement as HTMLElement;

  const schedule = debounce(() => run(), 120);
  function clear() { header.set(''); payload.set(''); status.hidden = true; claims.hidden = true; sigPanel.hidden = true; }
  function run() {
    const t = src.area.value;
    if (!t.trim()) { clear(); ctx.error(null); return; }
    try {
      const d = decodeJwt(t, Date.now());
      header.set(JSON.stringify(d.header, null, 2));
      payload.set(JSON.stringify(d.payload, null, 2));
      status.hidden = false;
      status.className = `notice jw-status ${d.status.kind === 'expired' || d.status.kind === 'notyet' ? 'notice--err' : 'notice--ok'}`;
      status.textContent = d.status.text;
      tbody.replaceChildren(...d.claims.map((c) => h('tr', null,
        h('td', null, c.key),
        h('td', null, c.value, c.date ? h('div', { class: 'muted' }, `${c.date.local}`, h('br'), `${c.date.utc} (${c.date.relative})`) : null),
        h('td', { class: 'muted' }, c.label))));
      claims.hidden = !d.claims.length;
      sig.set(d.signature || '(empty: unsigned token)');
      sigPanel.hidden = false;
      ctx.error(null);
      announce(`Decoded. ${d.status.text}`);
    } catch (e) {
      clear();
      ctx.error(e instanceof Error ? e.message : String(e));
    }
  }
}
