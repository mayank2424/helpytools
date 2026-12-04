import { uniqueNames } from './files';

/** Save one file through the browser's download flow. */
export function downloadFile(file: Blob, name?: string): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name || (file instanceof File ? file.name : 'download');
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Zip files (stored, no recompression for already-compressed media) and download. */
export async function zipFiles(files: File[], name: string): Promise<File> {
  const { zip } = await import('fflate');
  const names = uniqueNames(files.map((f) => f.name));
  const entries: Record<string, [Uint8Array, { level: 0 | 6 }]> = {};
  await Promise.all(files.map(async (f, i) => {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const compressed = /^(image|video|audio)\/|zip|pdf/.test(f.type);
    entries[names[i]] = [bytes, { level: compressed ? 0 : 6 }];
  }));
  const out = await new Promise<Uint8Array>((res, rej) => zip(entries, (err, data) => (err ? rej(err) : res(data))));
  return new File([out as BlobPart], name.endsWith('.zip') ? name : `${name}.zip`, { type: 'application/zip' });
}

export async function downloadZip(files: File[], name: string): Promise<void> {
  downloadFile(await zipFiles(files, name));
}

/** Copy text; resolves false when the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/** Copy a PNG blob as an image; false when unsupported. */
export async function copyImage(png: Blob): Promise<boolean> {
  try {
    if (typeof ClipboardItem === 'undefined') return false;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    return true;
  } catch { return false; }
}
