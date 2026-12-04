import type { ToolContext } from '../../kit/types';
import { h, dropZone, announce, debounce } from '../../kit/dom';
import { makeFile, renameExt, extOf } from '../../kit/files';
import { css, textInput, textOutput, looksBinary } from '../json-formatter/devkit';
import { scan, redact, mask, type Finding } from './logic';

const CSS = `
.ss-conf { font: 600 11px/1 var(--mono); text-transform: uppercase; letter-spacing: 0.05em; padding: 4px 6px; border-radius: 4px; border: 1px solid var(--rule-strong); white-space: nowrap; }
.ss-conf[data-c='high'] { color: var(--err); border-color: var(--err); }
.ss-conf[data-c='medium'] { color: var(--amber-text); border-color: var(--amber); }
.ss-file { font: 600 15px/1.4 var(--mono); margin: 0; overflow-wrap: anywhere; }
.ss-mask { font-family: var(--mono); overflow-wrap: anywhere; }
`;

const EXAMPLE = `# .env (the keys below are fakes in real formats)
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
GITHUB_TOKEN=ghp_a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8
DATABASE_URL=postgres://app:S3cr3tPa55@db.internal:5432/app
LOG_LEVEL=debug
`;

function table(findings: Finding[]) {
  return h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Line'), h('th', { scope: 'col' }, 'Kind'), h('th', { scope: 'col' }, 'Preview'), h('th', { scope: 'col' }, 'Confidence'))),
    h('tbody', null, findings.map((f) => h('tr', null,
      h('td', { class: 'mono' }, String(f.line)),
      h('td', null, f.name, f.note ? h('div', { class: 'muted dv-small' }, f.note) : null),
      h('td', { class: 'ss-mask' }, mask(f.value)),
      h('td', null, h('span', { class: 'ss-conf', dataset: { c: f.confidence } }, f.confidence)))))));
}

const summary = (f: Finding[]) => {
  const high = f.filter((x) => x.confidence === 'high').length;
  return f.length ? `Found ${f.length} likely ${f.length === 1 ? 'secret' : 'secrets'}${high ? ` (${high} high confidence)` : ''}.` : 'No secrets found.';
};

export function mount(root: HTMLElement, ctx: ToolContext) {
  const status = h('p', { role: 'status', id: 'ss-status', class: 'ss-file' });
  const results = h('div', { class: 'stack' });
  const out = textOutput('Redacted copy', { rows: 8, filename: () => 'redacted.txt', placeholder: 'The redacted text appears here.' });
  out.el.hidden = true;
  const live = debounce(() => {
    const t = src.area.value;
    ctx.error(null);
    if (!t.trim()) { status.textContent = ''; results.replaceChildren(); out.el.hidden = true; return; }
    const f = scan(t);
    status.textContent = summary(f);
    results.replaceChildren(f.length ? table(f) : '');
    out.set(redact(t, f)); out.el.hidden = !f.length;
    announce(status.textContent);
  }, 150);
  const src = textInput('Text to scan', { rows: 10, placeholder: 'Paste a .env file, config, log or any text.', example: () => EXAMPLE, onInput: () => live() });

  const drop = dropZone({
    multiple: true, label: 'Or drop .env, config and log files', hint: 'Any text files. Nothing is uploaded.',
    onFiles: (files) => scanFiles(files),
  });

  async function scanFiles(files: File[]) {
    ctx.error(null); ctx.reset();
    src.area.value = ''; out.el.hidden = true;
    const blocks: HTMLElement[] = [];
    const redacted: File[] = [];
    const lines: { label: string; value: string }[] = [];
    const skipped: string[] = [];
    let total = 0;
    for (const f of files) {
      if (f.size > 20_000_000) { skipped.push(`${f.name} (over 20 MB)`); continue; }
      const buf = new Uint8Array(await f.arrayBuffer());
      if (looksBinary(buf)) { skipped.push(`${f.name} (not a text file)`); continue; }
      const text = new TextDecoder().decode(buf);
      const found = scan(text);
      total += found.length;
      blocks.push(h('div', { class: 'stack', style: 'gap:8px' }, h('h3', { class: 'ss-file' }, `${f.name}: ${found.length} ${found.length === 1 ? 'finding' : 'findings'}`), found.length ? table(found) : null));
      lines.push({ label: f.name, value: `${found.length} ${found.length === 1 ? 'finding' : 'findings'}` });
      if (found.length) redacted.push(makeFile(redact(text, found), extOf(f.name) ? renameExt(f.name, extOf(f.name), '-redacted') : `${f.name}-redacted`, 'text/plain'));
    }
    results.replaceChildren(...blocks);
    status.textContent = blocks.length ? `Scanned ${blocks.length} ${blocks.length === 1 ? 'file' : 'files'}. ${summary(Array(total))}` : '';
    if (skipped.length) ctx.error(`Skipped ${skipped.join(', ')}. This tool scans text files such as .env, .json, .yaml and .log.`);
    if (redacted.length) {
      ctx.emitResult({ files: redacted, summary: `Redacted ${redacted.length} ${redacted.length === 1 ? 'file' : 'files'}.` });
      ctx.statement({ title: 'Secret scan', lines, total: { label: 'FINDINGS', value: String(total) }, note: 'Scanned on this device. Rotate any real key that was found.' });
    }
    if (status.textContent) announce(status.textContent);
  }

  root.append(css('secret-scanner', CSS), src.el, drop, status, results, out.el);
  if (ctx.initialFiles.length) scanFiles(ctx.initialFiles);
}
