/** Client-side access to the tool index (/tools.json), fetched once and cached in memory. */
import type { ClientTool } from '../tools/registry';
import { matchesAccept } from './files';
import { compatible } from './chain';

let cache: Promise<ClientTool[]> | null = null;

export function loadIndex(): Promise<ClientTool[]> {
  if (!cache) cache = fetch('/tools.json').then((r) => { if (!r.ok) throw new Error('index'); return r.json(); }).catch((e) => { cache = null; throw e; });
  return cache;
}

/** Tools that can open this file. */
export async function toolsFor(file: { name: string; type?: string }): Promise<ClientTool[]> {
  const all = await loadIndex();
  return all.filter((t) => t.a && t.a.length && matchesAccept(file, t.a));
}

/** Tools that can take this tool's outputs. */
export async function nextTools(outputs: string[] | undefined, exclude: string): Promise<ClientTool[]> {
  const all = await loadIndex();
  return all.filter((t) => t.s !== exclude && compatible(outputs, t.a));
}

/** Tools that accept every one of these files. */
export async function toolsForAll(files: { name: string; type?: string }[], exclude?: string): Promise<ClientTool[]> {
  const all = await loadIndex();
  return all.filter((t) => t.s !== exclude && t.a && t.a.length && files.every((f) => matchesAccept(f, t.a)));
}
