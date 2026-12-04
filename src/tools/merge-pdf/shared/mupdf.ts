/**
 * MuPDF engine (AGPL) on the page side: a one-time download of its WebAssembly from /engines/mupdf behind the
 * engine gate. The bytes are kept for the session and handed to each job's worker, which never fetches anything.
 */
import { engineGate, fetchWithProgress, type EngineGate } from '../../../kit/engine';

export const MUPDF_NAME = 'MuPDF';
export const MUPDF_MB = 10.4;
let bytes: Uint8Array | null = null;

export function mupdfGate(): EngineGate {
  return engineGate(MUPDF_NAME, MUPDF_MB, async (onProgress) => {
    if (bytes) return;
    bytes = await fetchWithProgress('/engines/mupdf/mupdf-wasm.wasm', (p) => onProgress(p, `Downloading ${MUPDF_NAME}`));
  });
}

/** A fresh copy of the engine bytes to transfer into a worker. */
export function mupdfWasm(): ArrayBuffer {
  if (!bytes) throw new Error('The MuPDF engine has not finished downloading yet.');
  return bytes.slice().buffer as ArrayBuffer;
}

export const mupdfReady = () => !!bytes;
