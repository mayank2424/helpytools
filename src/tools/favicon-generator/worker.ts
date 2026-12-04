/// <reference lib="webworker" />
import { expose } from '../../kit/worker-side';
import { resizePixels, encodePng, type Pixels } from '../convert-image/codec';
import { encodeIco } from '../convert-image/containers';

export interface In { master: Pixels; opaque: Pixels; pngs: { name: string; size: number; opaque?: boolean }[]; ico: number[] }
export interface Out { files: { name: string; bytes: Uint8Array }[] }

expose<In, Out>(async ({ master, opaque, pngs, ico }, progress) => {
  const files: { name: string; bytes: Uint8Array }[] = [];
  const cache = new Map<string, Uint8Array>();
  const png = async (size: number, op = false) => {
    const k = `${size}${op}`;
    if (!cache.has(k)) cache.set(k, await encodePng(await resizePixels(op ? opaque : master, size, size, 'lanczos3'), true));
    return cache.get(k)!;
  };
  const steps = pngs.length + 1;
  for (let i = 0; i < pngs.length; i++) {
    progress(i / steps, `Making ${pngs[i].name}`);
    files.push({ name: pngs[i].name, bytes: await png(pngs[i].size, pngs[i].opaque) });
  }
  progress(pngs.length / steps, 'Making favicon.ico');
  files.unshift({ name: 'favicon.ico', bytes: encodeIco(await Promise.all(ico.map(async (s) => ({ size: s, png: await png(s) })))) });
  return { files };
}, (o) => o.files.map((f) => f.bytes.buffer as ArrayBuffer).filter((b, i, a) => a.indexOf(b) === i));
