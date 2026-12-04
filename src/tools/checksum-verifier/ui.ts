import type { ToolContext } from '../../kit/types';
import { h, button, select, field, textarea, dropZone, fileList, progress, debounce, announce } from '../../kit/dom';
import { formatBytes, formatDuration } from '../../kit/format';
import { makeFile } from '../../kit/files';
import { runJob, isAbort } from '../../kit/job';
import { css, fileButton, loadTextFile } from '../json-formatter/devkit';
import { ALGOS, algoLabel, type Algo, type FileHashes } from '../hash-generator/algos';
import { parseExpected, sameHash, firstDiff, type Expected } from './logic';

const CSS = `
.cv-verdict { display: flex; flex-direction: column; gap: 8px; padding: 18px 20px; border-radius: var(--radius); border: 2px solid var(--ink); background: var(--card); }
.cv-verdict[data-ok='true'] { border-color: var(--ok); background: var(--ok-soft); }
.cv-verdict[data-ok='false'] { border-color: var(--err); background: var(--err-soft); }
.cv-word { font: 700 clamp(28px, 6vw, 44px)/1 var(--mono); letter-spacing: -0.02em; }
.cv-verdict[data-ok='true'] .cv-word { color: var(--ok); }
.cv-verdict[data-ok='false'] .cv-word { color: var(--err); }
.cv-hash { font: 400 13px/1.5 var(--mono); word-break: break-all; }
.cv-hash mark { background: var(--err); color: var(--card); border-radius: 2px; }
.cv-exp { min-height: 96px; }
.cv-detect { font: 400 13px/1.4 var(--mono); color: var(--muted); }
`;

const EXAMPLE_TEXT = 'hello HelpyTools\n';
const EXAMPLE_SHA256 = 'f393336c9e6cdc2307dd33bd775825202a68f607a3e38d2ae72c13500c2e09f9';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let file: File | null = null;
  let forced: Algo | '' = '';
  const cache = new Map<Algo, string>();
  let ctrl: AbortController | null = null;
  let job = 0;

  const listSlot = h('div');
  const prog = progress();
  const cancel = button('Cancel', () => ctrl?.abort(), 'ghost', { hidden: true });
  const drop = dropZone({
    label: 'Drop the file to check', hint: 'Any type, any size. Or click to choose. Nothing is uploaded.',
    onFiles: (f) => setFile(f[0]),
  });
  const expected = textarea({ rows: 3, class: 'textarea cv-exp', placeholder: 'Paste the checksum, for example a 64 character SHA-256 hash, or a line from SHA256SUMS.' });
  expected.addEventListener('input', () => schedule());
  const detect = h('p', { class: 'cv-detect', id: 'cv-detect' }, 'The algorithm is detected from the hash.');
  expected.setAttribute('aria-describedby', 'cv-detect');
  const algoSel = select([{ value: '', label: 'Detect from the hash' }, ...ALGOS.map((a) => ({ value: a.id, label: a.label }))], '', (v) => { forced = v as Algo | ''; check(); });
  const openSum = fileButton('Open checksum file', ['.sha256', '.sha1', '.md5', '.sha512', '.sha384', '.txt', 'text/plain', '.asc'], (f) => {
    loadTextFile(f, (v) => { expected.value = v; check(); }, (m) => ctx.error(m));
  });
  const example = button('Try an example', () => {
    expected.value = EXAMPLE_SHA256;
    setFile(makeFile(EXAMPLE_TEXT, 'hello-helpytools.txt', 'text/plain'));
  }, 'ghost', { class: 'btn--sm' });
  const verdict = h('div', { class: 'cv-verdict', 'aria-live': 'polite', hidden: true });
  const expField = field('Expected checksum', expected);
  expField.insertBefore(h('div', { class: 'dv-actions' }, example, openSum), expected);

  root.append(css('checksum-verifier', CSS),
    h('div', { class: 'split' }, h('div', { class: 'stack' }, drop, listSlot), h('div', { class: 'stack' }, expField, detect, field('Algorithm', algoSel))),
    h('div', { class: 'row' }, cancel), prog.el, verdict);

  function setFile(f: File) {
    ctrl?.abort();
    file = f; cache.clear(); ctx.error(null); ctx.reset();
    listSlot.replaceChildren(fileList([f], () => { ctrl?.abort(); file = null; cache.clear(); listSlot.replaceChildren(); verdict.hidden = true; ctx.reset(); }));
    check();
  }

  const schedule = debounce(() => check(), 200);

  async function check() {
    const my = ++job;
    const parsed = parseExpected(expected.value, forced || undefined, file?.name);
    verdict.hidden = true;
    if (!parsed) { ctx.error(null); detect.textContent = 'The algorithm is detected from the hash.'; return; }
    if ('error' in parsed) { ctx.error(parsed.error); detect.textContent = 'Waiting for a valid checksum.'; return; }
    ctx.error(null);
    detect.textContent = `${forced ? 'Using' : 'Detected'} ${algoLabel(parsed.algo)} (${parsed.hex.length} hex characters${parsed.from === 'base64' ? ', decoded from base64' : ''}).`;
    if (!file) return;
    let got = cache.get(parsed.algo);
    if (!got) {
      ctrl?.abort();
      const c = (ctrl = new AbortController());
      cancel.hidden = false;
      const t0 = performance.now();
      try {
        const [r] = await runJob<FileHashes[]>(() => new Worker(new URL('../hash-generator/worker.ts', import.meta.url), { type: 'module' }), { files: [file], algos: [parsed.algo] }, {
          signal: c.signal, onProgress: (p) => prog.set(p, `Hashing ${file!.name}`),
        });
        got = r.hashes[parsed.algo]!;
        cache.set(parsed.algo, got);
        if (my !== job) return;
        show(parsed, got, performance.now() - t0);
      } catch (e) {
        if (!isAbort(e)) ctx.error(`Could not read the file: ${e instanceof Error ? e.message : String(e)}`);
      } finally {
        if (ctrl === c) { prog.hide(); cancel.hidden = true; }
      }
      return;
    }
    show(parsed, got, 0);
  }

  function hashLine(label: string, value: string, diff: number) {
    const body = diff < 0 ? [value] : [value.slice(0, diff), h('mark', null, value.slice(diff, diff + 1)), value.slice(diff + 1)];
    return h('div', { class: 'stack', style: 'gap:2px' }, h('span', { class: 'label' }, label), h('span', { class: 'cv-hash' }, ...body));
  }

  function show(exp: Expected, got: string, ms: number) {
    const ok = sameHash(exp.hex, got);
    const diff = ok ? -1 : firstDiff(exp.hex, got);
    verdict.hidden = false;
    verdict.dataset.ok = String(ok);
    verdict.replaceChildren(
      h('p', { class: 'cv-word' }, ok ? 'Match' : 'No match'),
      h('p', null, ok
        ? `${file!.name} has exactly this ${algoLabel(exp.algo)} checksum. The file is intact.`
        : `${file!.name} does not have this ${algoLabel(exp.algo)} checksum. The first difference is at character ${diff + 1}. Download the file again from the official source.`),
      hashLine('Expected', exp.hex, diff),
      hashLine('This file', got, diff),
    );
    announce(ok ? 'Match. The checksum is the same.' : 'No match. The checksum is different.');
    ctx.statement({
      title: 'Checksum statement',
      lines: [
        { label: 'File', value: file!.name.length > 26 ? `${file!.name.slice(0, 25)}...` : file!.name },
        { label: 'Size', value: formatBytes(file!.size) },
        { label: 'Algorithm', value: algoLabel(exp.algo) },
      ],
      total: { label: 'RESULT', value: ok ? 'MATCH' : 'NO MATCH' },
      note: ms ? `Hashed in ${formatDuration(ms)}.` : undefined,
    });
  }

  if (ctx.initialFiles[0]) setFile(ctx.initialFiles[0]);
}
