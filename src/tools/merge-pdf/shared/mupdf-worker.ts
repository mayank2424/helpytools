/// <reference lib="webworker" />
/** Worker-side MuPDF loader. The page passes the wasm bytes in, so nothing is fetched here. */
import { msg, looksLikePdf } from './errors';

type Mupdf = typeof import('mupdf');
let mod: Promise<Mupdf> | null = null;

export function loadMupdf(wasm: ArrayBuffer): Promise<Mupdf> {
  if (!mod) {
    (globalThis as unknown as { $libmupdf_wasm_Module: unknown }).$libmupdf_wasm_Module = {
      wasmBinary: wasm,
      locateFile: (f: string) => `/engines/mupdf/${f}`,
      print: () => undefined,
      printErr: () => undefined,
    };
    mod = import('mupdf');
  }
  return mod;
}

/** Open a PDF with MuPDF. With `password`, authenticates; without, refuses locked files with a plain message. */
export function openMupdf(m: Mupdf, bytes: ArrayBuffer | Uint8Array, name: string, password?: string) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!looksLikePdf(u8)) throw new Error(msg.corrupt(name));
  let doc: InstanceType<Mupdf['PDFDocument']>;
  try {
    doc = new m.PDFDocument(u8);
  } catch {
    throw new Error(msg.corrupt(name));
  }
  if (doc.needsPassword()) {
    if (password === undefined) { doc.destroy?.(); throw new Error(msg.locked(name)); }
    if (!doc.authenticatePassword(password)) { doc.destroy?.(); throw new Error(msg.wrongPassword); }
  }
  let count = 0;
  try { count = doc.countPages(); } catch { count = 0; }
  if (count < 1) throw new Error(msg.corrupt(name));
  return doc;
}
