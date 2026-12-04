import type { ToolContext } from '../../kit/types';
import { h, button, checkbox, segmented, dropZone, debounce, announce, copyButton, objectUrlSlot, progress } from '../../kit/dom';
import { makeFile, baseName } from '../../kit/files';
import { formatBytes } from '../../kit/format';
import { downloadFile } from '../../kit/download';
import { runJob } from '../../kit/job';
import { css, textInput, textOutput } from '../json-formatter/devkit';
import { encodeText, encodeBytes, decodeToBytes, bytesToText, parseDataUrl, sniff, Base64Error } from './logic';

const MAX_FILE = 100_000_000;
const SHOW_MAX = 1_000_000;
const WORKER_OVER = 1_000_000;

const CSS = `
.b64-bin { display: flex; flex-direction: column; gap: 12px; }
.b64-bin img { max-height: 280px; width: auto; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); }
`;

type Dir = 'encode' | 'decode';
type Src = 'text' | 'file';

export function mount(root: HTMLElement, ctx: ToolContext) {
  let dir: Dir = 'encode';
  let src: Src = 'text';
  let urlSafe = false;
  let wrap = false;
  let dataUrl = false;
  let file: File | null = null;
  let fileOut = '';
  const imgUrl = objectUrlSlot();

  const input = textInput('Text to encode', {
    rows: 10,
    placeholder: 'Type or paste text here.',
    example: () => (dir === 'encode' ? 'Hello from HelpyTools. Unicode works too: café, naïve, 東京.' : 'eyJ1c2VyIjoiYXNoYSIsInJvbGUiOiJhZG1pbiIsImV4cCI6MTc5ODc2MTYwMH0='),
    onInput: () => schedule(),
  });
  const out = textOutput('Base64', { rows: 10, filename: () => (dir === 'encode' ? 'encoded.txt' : 'decoded.txt') });
  const binBox = h('div', { class: 'b64-bin panel', hidden: true });

  // File mode
  const prog = progress();
  const drop = dropZone({
    multiple: false, label: 'Drop a file here',
    hint: 'or click to choose. Nothing is uploaded.',
    onFiles: (f) => { file = f[0]; runFile(); },
  });
  const fileOutArea = h('textarea', { class: 'textarea dv-out', readonly: true, rows: 8, id: 'b64-file-out' }) as HTMLTextAreaElement;
  const fileNote = h('p', { class: 'muted dv-small' });
  const fileCopy = copyButton(() => fileOut);
  const fileDl = button('Download .txt', () => { if (file && fileOut) downloadFile(makeFile(fileOut, `${baseName(file.name)}.b64.txt`, 'text/plain')); }, 'ghost', { class: 'btn--sm' });
  const fileOutWrap = h('div', { class: 'field', hidden: true },
    h('div', { class: 'dv-head' }, h('label', { for: 'b64-file-out' }, 'Base64 of your file'), h('div', { class: 'dv-actions' }, fileCopy, fileDl)),
    fileOutArea, fileNote);

  const dirSeg = segmented('Direction', [{ value: 'encode', label: 'Encode' }, { value: 'decode', label: 'Decode' }], dir, (v) => { dir = v as Dir; layout(); });
  const srcSeg = segmented('Source', [{ value: 'text', label: 'Text' }, { value: 'file', label: 'File' }], src, (v) => { src = v as Src; layout(); });
  const urlBox = checkbox('URL-safe (- and _, no padding)', false, (v) => { urlSafe = v; refresh(); });
  const wrapBox = checkbox('Wrap lines at 76', false, (v) => { wrap = v; refresh(); });
  const dataBox = checkbox('As a data: URL', false, (v) => { dataUrl = v; refresh(); });

  const textPane = h('div', { class: 'split' }, input.el, h('div', { class: 'stack' }, out.el, binBox));
  const filePane = h('div', { class: 'stack', hidden: true }, drop, prog.el, fileOutWrap);
  root.append(
    css('base64', CSS),
    h('div', { class: 'toolbar' },
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Direction'), dirSeg),
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Source'), srcSeg),
      urlBox, wrapBox, dataBox),
    textPane, filePane,
  );

  function layout() {
    textPane.hidden = src !== 'text';
    filePane.hidden = src !== 'file';
    const enc = dir === 'encode';
    urlBox.hidden = !enc; wrapBox.hidden = !enc; dataBox.hidden = !enc || src !== 'file';
    (input.el.querySelector('label') as HTMLLabelElement).textContent = enc ? 'Text to encode' : 'Base64 to decode';
    input.area.placeholder = enc ? 'Type or paste text here.' : 'Paste Base64 or a data: URL here.';
    (out.el.querySelector('label') as HTMLLabelElement).textContent = enc ? 'Base64' : 'Decoded text';
    drop.querySelector('.drop__label')!.textContent = enc ? 'Drop any file to encode' : 'Drop a text file containing Base64';
    file = null; fileOut = ''; fileOutWrap.hidden = true;
    ctx.reset();
    if (src === 'text') { input.area.value = ''; runText(); } else { out.set(''); binBox.hidden = true; }
  }
  const refresh = () => { if (src === 'text') runText(); else if (file) runFile(); };
  const schedule = debounce(() => runText(), 120);

  function runText() {
    const text = input.area.value;
    binBox.hidden = true;
    ctx.error(null);
    if (!text) { out.set(''); return; }
    if (dir === 'encode') { out.set(encodeText(text, { urlSafe, wrap })); return; }
    const du = parseDataUrl(text);
    let bytes: Uint8Array;
    try { bytes = decodeToBytes(du ? du.data : text); } catch (e) {
      out.set('');
      ctx.error(e instanceof Base64Error ? e.message : 'This is not valid Base64.');
      return;
    }
    const asText = du && !/^text\/|json|xml/.test(du.mime) ? null : bytesToText(bytes);
    if (asText !== null) { out.set(asText); announce('Decoded'); return; }
    out.set('');
    showBinary(bytes, du?.mime);
  }

  function showBinary(bytes: Uint8Array, mimeHint?: string) {
    const kind = sniff(bytes, mimeHint);
    const f = makeFile(bytes as BlobPart, `decoded.${kind.ext}`, kind.mime);
    const isImg = kind.mime.startsWith('image/');
    binBox.hidden = false;
    binBox.replaceChildren(
      h('p', null, `This decodes to ${formatBytes(bytes.length)} of binary data${kind.ext !== 'bin' ? ` that looks like a ${kind.ext.toUpperCase()} file` : ''}, not text.`),
      isImg ? h('img', { src: imgUrl(f), alt: `Decoded ${kind.ext.toUpperCase()} image` }) : null,
      h('div', { class: 'row' }, button(`Download decoded.${kind.ext}`, () => downloadFile(f), '', { class: 'btn--sm' })),
    );
    announce(`Decoded ${formatBytes(bytes.length)} of binary data`);
  }

  async function runFile() {
    if (!file) return;
    const f = file;
    ctx.reset(); ctx.error(null);
    fileOutWrap.hidden = true;
    if (f.size > MAX_FILE) { ctx.error(`${f.name} is ${formatBytes(f.size)}. This tool handles files up to 100 MB.`); return; }
    const t0 = performance.now();
    const worker = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    try {
      prog.busy(dir === 'encode' ? 'Encoding' : 'Decoding');
      if (dir === 'encode') {
        const bytes = new Uint8Array(await f.arrayBuffer());
        let b64 = f.size > WORKER_OVER
          ? await runJob<string>(worker, { op: 'encode', bytes, urlSafe, wrap }, { transfer: [bytes.buffer] })
          : encodeBytes(bytes, { urlSafe, wrap });
        if (dataUrl) b64 = `data:${f.type || 'application/octet-stream'};base64,${b64.replace(/\n/g, '')}`;
        fileOut = b64;
        fileOutArea.value = b64.length > SHOW_MAX ? `${b64.slice(0, SHOW_MAX)}\n...` : b64;
        fileNote.textContent = `${f.name}: ${formatBytes(f.size)} became ${formatBytes(b64.length)} of Base64.${b64.length > SHOW_MAX ? ' Only the first 1 MB is shown; Copy and Download include all of it.' : ''}`;
        fileOutWrap.hidden = false;
        ctx.statement({ title: 'Base64 statement', lines: [{ label: 'File', value: f.name }, { label: 'Input', value: formatBytes(f.size) }, { label: 'Base64', value: formatBytes(b64.length) }], total: { label: 'ENCODED', value: formatBytes(b64.length) }, note: `Took ${Math.round(performance.now() - t0)} ms.` });
        announce('File encoded');
      } else {
        const raw = await f.text();
        const du = parseDataUrl(raw);
        const text = du ? du.data : raw;
        const bytes = text.length > WORKER_OVER ? await runJob<Uint8Array>(worker, { op: 'decode', text }) : decodeToBytes(text);
        const kind = sniff(bytes, du?.mime);
        const name = `${baseName(f.name).replace(/\.b64$/i, '')}.${kind.ext}`;
        ctx.emitResult({ files: [makeFile(bytes as BlobPart, name, kind.mime)], summary: `Decoded ${formatBytes(raw.length)} of Base64 into a ${formatBytes(bytes.length)} ${kind.ext.toUpperCase()} file.` });
        ctx.statement({ title: 'Base64 statement', lines: [{ label: 'Input', value: f.name }, { label: 'Detected', value: kind.ext.toUpperCase() }], total: { label: 'DECODED', value: formatBytes(bytes.length) }, note: `Took ${Math.round(performance.now() - t0)} ms.` });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      ctx.error(dir === 'decode' ? `${f.name} does not contain valid Base64. ${msg}` : `Could not encode ${f.name}: ${msg}`);
    } finally { prog.hide(); }
  }

  layout();
  if (ctx.initialFiles[0]) { src = 'file'; srcSeg.querySelectorAll('button')[1].click(); file = ctx.initialFiles[0]; runFile(); }
}
