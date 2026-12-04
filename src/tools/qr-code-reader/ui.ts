import type { ToolContext } from '../../kit/types';
import { h, button, dropZone, copyButton, announce } from '../../kit/dom';
import { css } from '../json-formatter/devkit';
import { formatName, isWebAddress, box, unique, type ReadOut, type Found } from './logic';

const CSS = `
.qr-view { position: relative; display: grid; place-items: center; background: var(--paper-2); border: 1px solid var(--rule); border-radius: 10px; padding: 12px; min-height: 200px; }
.qr-view canvas, .qr-view video { max-width: 100%; max-height: 480px; height: auto; border-radius: 6px; }
.qr-results { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.qr-item { display: flex; flex-direction: column; gap: 8px; padding: 14px; border: 1px solid var(--rule); border-radius: 8px; background: var(--card); }
.qr-item__head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; }
.qr-fmt { font: 600 13px/1 var(--mono); letter-spacing: 0.04em; text-transform: uppercase; }
`;

type Reply = { id: number; ok: true; result: ReadOut } | { id: number; ok: false; message: string };

export function mount(root: HTMLElement, ctx: ToolContext) {
  let worker: Worker | null = null;
  let nextId = 0;
  const waiting = new Map<number, (r: Reply) => void>();
  const getWorker = () => {
    if (worker) return worker;
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (ev: MessageEvent<Reply>) => { waiting.get(ev.data.id)?.(ev.data); waiting.delete(ev.data.id); };
    worker.onerror = () => { for (const [, fn] of waiting) fn({ id: -1, ok: false, message: 'The reader stopped unexpectedly.' }); waiting.clear(); worker = null; };
    return worker;
  };
  const ask = (msg: { file: Blob } | { pixels: ImageData }, transfer: Transferable[] = []) => new Promise<Reply>((resolve) => {
    const id = ++nextId; waiting.set(id, resolve); getWorker().postMessage({ id, ...msg }, transfer);
  });

  const status = h('p', { class: 'muted', role: 'status' });
  const canvas = h('canvas', { role: 'img', 'aria-label': 'The image you chose, with found codes outlined' }) as HTMLCanvasElement;
  const video = h('video', { muted: true, playsinline: true, 'aria-label': 'Camera preview' }) as HTMLVideoElement;
  video.setAttribute('playsinline', '');
  const view = h('div', { class: 'qr-view', hidden: true }, canvas, video);
  const results = h('ol', { class: 'qr-results', 'aria-label': 'Codes found' });
  let stream: MediaStream | null = null;
  let scanning = false;

  const drop = dropZone({
    accept: ['image/*'], label: 'Drop an image with a QR code or barcode', hint: 'or click to choose, or paste a screenshot. Nothing is uploaded.',
    onFiles: ([f]) => readFile(f),
    onReject: ([f]) => ctx.error(`${f.name} is not an image. Choose a PNG, JPEG, WebP or GIF picture of the code.`),
  });
  const camBtn = button('Use camera', () => (stream ? stopCamera() : startCamera()), 'ghost');

  function show(found: Found[]) {
    results.replaceChildren(...found.map((f) => {
      const b = box(f.position);
      return h('li', { class: 'qr-item' },
        h('div', { class: 'qr-item__head' }, h('span', { class: 'qr-fmt' }, formatName(f.format)), copyButton(() => f.text, 'Copy text')),
        h('pre', { class: 'dv-pre', role: 'region', 'aria-label': `${formatName(f.format)} contents`, tabindex: '0' }, f.text),
        isWebAddress(f.text) ? h('p', { class: 'muted dv-small' }, 'This is a web address. Check it before you open it.') : null,
        h('p', { class: 'muted dv-small mono' }, `Position: x ${b.x}, y ${b.y}, ${b.w} by ${b.h} px`));
    }));
  }

  function outline(found: Found[], scaleX: number, scaleY: number) {
    const c = canvas.getContext('2d')!;
    c.lineWidth = Math.max(3, canvas.width / 200);
    c.strokeStyle = '#E9A23B';
    for (const f of found) {
      const p = f.position;
      c.beginPath();
      [p.topLeft, p.topRight, p.bottomRight, p.bottomLeft].forEach((pt, i) => (i ? c.lineTo(pt.x * scaleX, pt.y * scaleY) : c.moveTo(pt.x * scaleX, pt.y * scaleY)));
      c.closePath(); c.stroke();
    }
  }

  async function readFile(f: File) {
    stopCamera();
    ctx.error(null); results.replaceChildren();
    status.textContent = `Reading ${f.name}`;
    let bmp: ImageBitmap | null = null;
    try { bmp = await createImageBitmap(f); } catch { /* reported below */ }
    if (!bmp) { status.textContent = ''; view.hidden = true; ctx.error(`${f.name} could not be opened as an image. Choose a PNG, JPEG, WebP or GIF file.`); return; }
    const maxW = 1600;
    const s = Math.min(1, maxW / bmp.width);
    canvas.width = Math.round(bmp.width * s); canvas.height = Math.round(bmp.height * s);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const natural = { w: bmp.width, h: bmp.height };
    bmp.close();
    video.hidden = true; canvas.hidden = false; view.hidden = false;
    const r = await ask({ file: f });
    if (!r.ok) {
      status.textContent = '';
      ctx.error(r.message === 'NOT_IMAGE' ? `${f.name} could not be opened as an image. Choose a PNG, JPEG, WebP or GIF file.` : `The reader failed: ${r.message}. Check your connection the first time you use it, then try again.`);
      return;
    }
    const found = unique(r.result.found);
    // Positions are in the worker's (possibly scaled) pixels; map them to the canvas.
    outline(found, canvas.width / r.result.width, canvas.height / r.result.height);
    if (!found.length) {
      status.textContent = '';
      ctx.error(`No QR code or barcode found in ${f.name}. Try a sharper, closer image with the whole code in view.`);
      return;
    }
    // Report positions in the original image's pixels.
    const k = natural.w / r.result.width;
    const scaled = found.map((x) => ({ ...x, position: Object.fromEntries(Object.entries(x.position).map(([n, p]) => [n, { x: p.x * k, y: p.y * k }])) as Found['position'] }));
    show(scaled);
    status.textContent = found.length === 1 ? `Found 1 code in ${f.name}.` : `Found ${found.length} codes in ${f.name}.`;
    announce(status.textContent);
  }

  async function startCamera() {
    ctx.error(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      ctx.error('Camera access is not available here. It needs a secure (https) page and a browser that allows it. Choose an image instead.');
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      ctx.error(name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Camera permission was denied. Allow the camera in your browser settings for this site, or choose an image instead.'
        : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'No camera was found on this device. Choose an image instead.'
          : 'The camera could not be started. Close other apps using it, or choose an image instead.');
      stream = null; return;
    }
    video.srcObject = stream;
    await video.play().catch(() => undefined);
    canvas.hidden = true; video.hidden = false; view.hidden = false;
    camBtn.textContent = 'Stop camera';
    status.textContent = 'Point the camera at a code.';
    results.replaceChildren();
    scanning = true;
    loop();
  }

  function stopCamera() {
    scanning = false;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null; video.srcObject = null;
    camBtn.textContent = 'Use camera';
  }

  const grab = document.createElement('canvas');
  async function loop() {
    while (scanning && stream) {
      if (video.videoWidth) {
        grab.width = video.videoWidth; grab.height = video.videoHeight;
        const c = grab.getContext('2d', { willReadFrequently: true })!;
        c.drawImage(video, 0, 0);
        const px = c.getImageData(0, 0, grab.width, grab.height);
        const r = await ask({ pixels: px }, [px.data.buffer]);
        if (!scanning) return;
        if (r.ok && r.result.found.length) {
          const found = unique(r.result.found);
          canvas.width = grab.width; canvas.height = grab.height;
          canvas.getContext('2d')!.drawImage(grab, 0, 0);
          outline(found, 1, 1);
          stopCamera();
          video.hidden = true; canvas.hidden = false;
          show(found);
          status.textContent = found.length === 1 ? 'Found 1 code.' : `Found ${found.length} codes.`;
          announce(status.textContent);
          return;
        }
        if (!r.ok) { stopCamera(); ctx.error(`The reader failed: ${r.message}.`); return; }
      }
      await new Promise((res) => setTimeout(res, 250));
    }
  }

  root.append(css('qr-code-reader', CSS), drop, h('div', { class: 'row' }, camBtn, status), view, results);
  if (ctx.initialFiles[0]) readFile(ctx.initialFiles[0]);
  return () => { stopCamera(); worker?.terminate(); };
}
