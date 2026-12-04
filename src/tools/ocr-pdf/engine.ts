/**
 * Tesseract OCR on the page side. tesseract.js runs recognition in its own worker; every file it needs (worker,
 * WebAssembly core, English model) comes from /engines/tesseract on this origin.
 */
import type Tesseract from 'tesseract.js';
import { engineGate, type EngineGate } from '../../kit/engine';

export const OCR_NAME = 'Tesseract OCR';
/** worker.min.js (0.1 MB) + one LSTM core (3.7 MB) + eng.traineddata.gz (2.8 MB). */
export const OCR_MB = 6.6;

let worker: Tesseract.Worker | null = null;
let starting: Promise<Tesseract.Worker> | null = null;
let onLog: ((m: Tesseract.LoggerMessage) => void) | null = null;

export function ocrReady() { return !!worker; }

/** Create (or reuse) the OCR worker. `progress` gets 0..1 while the engine and model load. */
export function getOcr(progress?: (p: number, label: string) => void): Promise<Tesseract.Worker> {
  if (worker) return Promise.resolve(worker);
  if (!starting) {
    starting = (async () => {
      const { createWorker, OEM } = await import('tesseract.js');
      const base = `${location.origin}/engines/tesseract`;
      const w = await createWorker('eng', OEM.LSTM_ONLY, {
        workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, gzip: true, workerBlobURL: false,
        logger: (m) => onLog?.(m),
        errorHandler: () => undefined,
      });
      worker = w;
      return w;
    })();
    starting.catch(() => undefined).finally(() => { starting = null; });
  }
  onLog = (m) => {
    if (!progress) return;
    if (m.status === 'loading tesseract core') progress(m.progress * 0.5, 'Loading the OCR engine');
    else if (m.status.startsWith('loading language')) progress(0.5 + m.progress * 0.45, 'Loading the English model');
    else if (m.status.startsWith('initializ')) progress(0.97, 'Starting OCR');
  };
  return starting!;
}

export function ocrGate(): EngineGate {
  return engineGate(OCR_NAME, OCR_MB, async (onProgress) => { await getOcr((p, label) => onProgress(p, label)); });
}

/** Stop the OCR worker at once (used by Cancel). The next run starts a fresh one from the browser cache. */
export async function stopOcr() {
  const w = worker;
  worker = null;
  onLog = null;
  if (w) await w.terminate().catch(() => undefined);
}

/** Route recognition progress (0..1 for the current page) to `fn`. */
export function onRecognize(fn: (p: number) => void) {
  onLog = (m) => { if (m.status === 'recognizing text') fn(m.progress); };
}
