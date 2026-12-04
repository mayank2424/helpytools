import { unzipSync } from 'fflate';
import { expose } from '../../kit/worker-side';

export interface UnzipInput { data: ArrayBuffer; names: string[] }
export interface UnzipOutput { files: { name: string; data: Uint8Array }[] }

expose<UnzipInput, UnzipOutput>(({ data, names }, progress) => {
  const want = new Set(names);
  progress(0.1, 'Extracting');
  let out: Record<string, Uint8Array>;
  try {
    out = unzipSync(new Uint8Array(data), { filter: (f) => want.has(f.name) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/compression/i.test(msg)) throw new Error('This zip uses a compression method this tool can not open. Try the Open RAR and 7z files tool, which handles more methods.');
    throw new Error('The zip is damaged and could not be extracted.');
  }
  progress(1, 'Done');
  const files = names.filter((n) => out[n]).map((n) => ({ name: n, data: out[n] }));
  return { files };
}, (r) => r.files.map((f) => f.data.buffer as ArrayBuffer));
