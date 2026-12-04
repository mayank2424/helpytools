import type { ToolContext } from '../../kit/types';
import { h, button, dropZone, copyButton, announce, progress, objectUrlSlot } from '../../kit/dom';
import { engineGate } from '../../kit/engine';
import { renameExt } from '../../kit/files';
import { formatDuration } from '../../kit/format';
import { cleanOcrText, countWords, confidenceLabel, averageConfidence, combine } from './logic';

const BASE = '/engines/tesseract/';
const NAME = 'Tesseract OCR';

const CSS = `
.ocr .ocr-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}
.ocr .ocr-item{display:grid;grid-template-columns:minmax(0,180px) minmax(0,1fr);gap:16px;padding:14px;border:1px solid var(--rule);border-radius:8px;background:var(--card)}
.ocr .ocr-item img{width:100%;height:auto;max-height:200px;object-fit:contain;background:var(--paper-2);border-radius:6px}
.ocr .ocr-body{display:flex;flex-direction:column;gap:8px;min-width:0}
.ocr .ocr-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px}
.ocr .ocr-name{font:600 13px/1.3 var(--mono);word-break:break-all}
.ocr .ocr-conf{font:12px/1 var(--mono);color:var(--muted)}
.ocr .ocr-text{min-height:120px;width:100%;font:14px/1.5 var(--mono)}
@media (max-width:560px){.ocr .ocr-item{grid-template-columns:1fr}}
`;

interface TessWorker { recognize(img: Blob): Promise<{ data: { text: string; confidence: number } }>; terminate(): Promise<unknown> }
interface Item { file: File; text: string; confidence: number; words: number; done: boolean }

let tess: TessWorker | null = null;
let onLog: ((m: { status: string; progress: number }) => void) | null = null;

async function makeWorker(onProgress?: (p: number, label?: string) => void): Promise<TessWorker> {
  const T = await import('tesseract.js');
  const origin = location.origin;
  // Progress while loading: core, then the English model, then start up.
  const steps: Record<string, [number, number]> = { 'loading tesseract core': [0, 0.55], 'loading language traineddata': [0.55, 0.95], 'initializing api': [0.95, 1] };
  onLog = (m) => { const s = steps[m.status]; if (s) onProgress?.(s[0] + (s[1] - s[0]) * m.progress, `Downloading ${NAME}`); };
  const w = await T.createWorker('eng', 1, {
    workerPath: `${origin}${BASE}worker.min.js`,
    corePath: `${origin}${BASE}`,
    langPath: `${origin}${BASE}`,
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => onLog?.(m),
  });
  return w as unknown as TessWorker;
}

export function mount(root: HTMLElement, ctx: ToolContext) {
  let items: Item[] = [];
  let queue: File[] = [];
  let running = false;
  let ready = false;
  let cancelled = false;
  const urls: ReturnType<typeof objectUrlSlot>[] = [];

  const gate = engineGate(NAME, 7, async (onProgress) => { tess ??= await makeWorker(onProgress); });
  const waiting = h('p', { class: 'notice', hidden: true });
  const prog = progress();
  const list = h('ol', { class: 'ocr-list', 'aria-label': 'Text found in each image' });
  const cancel = button('Cancel', () => stop(), 'ghost', { hidden: true });
  const copyAll = copyButton(() => combine(items.filter((i) => i.done).map((i) => ({ name: i.file.name, text: i.text }))), 'Copy all text');
  copyAll.hidden = true;
  const clear = button('Clear', () => { items = []; list.replaceChildren(); copyAll.hidden = true; clear.hidden = true; ctx.reset(); ctx.error(null); }, 'ghost', { class: 'btn--sm', hidden: true });

  gate.ready.then(() => { ready = true; waiting.hidden = true; pump(); });

  const drop = dropZone({
    accept: ctx.meta.accepts, multiple: true, label: 'Drop images with text', hint: 'or click to choose, or paste a screenshot. Nothing is uploaded.',
    onFiles: (f) => add(f),
    onReject: (bad) => ctx.error(`${bad[0].name} is not an image this tool reads. Choose a PNG, JPEG, WebP, GIF or BMP picture.`),
  });

  function add(files: File[]) {
    ctx.error(null);
    queue.push(...files);
    if (!ready) { waiting.hidden = false; waiting.textContent = `${queue.length === 1 ? queue[0].name : `${queue.length} images`} ready. Download ${NAME} above to read the text.`; return; }
    pump();
  }

  function stop() {
    cancelled = true; queue = [];
    if (tess) { void tess.terminate(); tess = null; }
    announce('Cancelled.');
  }

  function card(item: Item) {
    const slot = objectUrlSlot(); urls.push(slot);
    const img = h('img', { src: slot(item.file), alt: `The image ${item.file.name}` });
    const ta = h('textarea', { class: 'textarea ocr-text', readonly: true, 'aria-label': `Text found in ${item.file.name}`, 'data-ocr-text': '' }) as HTMLTextAreaElement;
    const conf = h('span', { class: 'ocr-conf', 'data-ocr-confidence': '' }, 'Reading');
    const note = h('p', { class: 'muted', style: 'font-size:13px', hidden: true });
    const li = h('li', { class: 'ocr-item' }, img, h('div', { class: 'ocr-body' },
      h('div', { class: 'ocr-head' }, h('span', { class: 'ocr-name' }, item.file.name), conf, copyButton(() => ta.value, 'Copy text')), ta, note));
    list.append(li);
    return {
      fill() {
        ta.value = item.text;
        conf.textContent = item.words ? `Confidence ${confidenceLabel(item.confidence)}` : 'No text found';
        if (!item.words) { note.hidden = false; note.textContent = 'No text was found. Try a sharper or larger picture of the text.'; }
        else if (item.confidence < 60) { note.hidden = false; note.textContent = 'Low confidence: the picture may be blurry, tilted or small. Check the text.'; }
      },
      remove() { li.remove(); },
    };
  }

  async function pump() {
    if (running || !ready || !queue.length) return;
    running = true; cancelled = false; cancel.hidden = false;
    const t0 = performance.now();
    let done = 0;
    const total = queue.length;
    const fresh: Item[] = [];
    try {
      while (queue.length && !cancelled) {
        const file = queue.shift()!;
        prog.set(done / total, `Reading ${file.name}`);
        let bmp: ImageBitmap | null = null;
        try { bmp = await createImageBitmap(file); } catch { /* reported below */ }
        if (!bmp) { ctx.error(`${file.name} could not be opened as an image. It may be damaged. Choose a PNG, JPEG, WebP, GIF or BMP file.`); done++; continue; }
        bmp.close();
        const item: Item = { file, text: '', confidence: 0, words: 0, done: false };
        const c = card(item);
        onLog = (m) => { if (m.status === 'recognizing text') prog.set((done + m.progress) / total, `Reading ${file.name}`); };
        tess ??= await makeWorker((p) => prog.set(p, `Loading ${NAME}`));
        let r: { data: { text: string; confidence: number } };
        try { r = await tess.recognize(file); } catch (e) {
          if (cancelled) { c.remove(); break; }
          throw e;
        }
        item.text = cleanOcrText(r.data.text);
        item.words = countWords(item.text);
        item.confidence = item.words ? r.data.confidence : 0;
        item.done = true;
        c.fill();
        items.push(item); fresh.push(item);
        done++;
      }
      if (fresh.length) publish(performance.now() - t0);
    } catch (e) {
      if (!cancelled) ctx.error(`The text could not be read: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      running = false; prog.hide(); cancel.hidden = true;
      if (queue.length && !cancelled) pump();
    }
  }

  function publish(ms: number) {
    const doneItems = items.filter((i) => i.done);
    copyAll.hidden = !doneItems.length; clear.hidden = !doneItems.length;
    const words = doneItems.reduce((n, i) => n + i.words, 0);
    ctx.emitResult({
      files: doneItems.map((i) => new File([`${i.text}\n`], renameExt(i.file.name, 'txt'), { type: 'text/plain' })),
      summary: `${words} words from ${doneItems.length} ${doneItems.length === 1 ? 'image' : 'images'}.`,
    });
    ctx.statement({
      title: 'OCR statement',
      lines: [
        ...doneItems.slice(0, 8).map((i) => ({ label: i.file.name.length > 22 ? `${i.file.name.slice(0, 19)}...` : i.file.name, value: i.words ? `${i.words} words, ${Math.round(i.confidence)}%` : 'no text' })),
        ...(doneItems.length > 8 ? [{ label: 'More images', value: String(doneItems.length - 8) }] : []),
        { label: 'Average confidence', value: `${averageConfidence(doneItems)}%` },
        { label: 'Time', value: formatDuration(ms) },
      ],
      total: { label: 'WORDS', value: String(words) },
      note: 'Read on this device with Tesseract (English).',
    });
    announce(`Text found: ${words} words.`);
  }

  root.classList.add('ocr');
  root.append(h('style', null, CSS), gate.el, drop, waiting, h('div', { class: 'row' }, cancel), prog.el,
    h('div', { class: 'toolbar' }, copyAll, clear), list);
  if (ctx.initialFiles.length) add(ctx.initialFiles.filter((f) => f.type.startsWith('image/')));
  return () => { for (const u of urls) u(null); };
}
