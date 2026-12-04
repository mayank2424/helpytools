/** Zip naming helpers. No DOM. */

/** Clean a path for use inside a zip: forward slashes, no leading slash, no "." or ".." parts. */
export function cleanPath(p: string): string {
  return p.replace(/\\/g, '/').split('/').filter((s) => s && s !== '.' && s !== '..').join('/') || 'file';
}

/** Make every path unique (case-insensitive, as on Mac and Windows): a.txt, a (2).txt. */
export function uniquePaths(paths: string[]): string[] {
  const seen = new Set<string>();
  return paths.map((raw) => {
    const p = cleanPath(raw);
    let out = p;
    let n = 2;
    const slash = p.lastIndexOf('/');
    const dir = slash >= 0 ? p.slice(0, slash + 1) : '';
    const file = p.slice(slash + 1);
    const dot = file.lastIndexOf('.');
    const base = dot > 0 ? file.slice(0, dot) : file;
    const ext = dot > 0 ? file.slice(dot) : '';
    while (seen.has(out.toLowerCase())) out = `${dir}${base} (${n++})${ext}`;
    seen.add(out.toLowerCase());
    return out;
  });
}

/** Archive file name from what the user typed: never empty, no path characters, ends in .zip. */
export function archiveName(typed: string): string {
  const s = typed.trim().replace(/\.zip$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[.\s-]+|[\s-]+$/g, '');
  return `${s || 'archive'}.zip`;
}

/** Files that are already compressed gain nothing from deflate. */
export function alreadyCompressed(name: string): boolean {
  return /\.(jpe?g|png|gif|webp|avif|heic|heif|jxl|mp4|m4v|mov|mkv|webm|avi|mp3|m4a|aac|ogg|opus|flac|zip|7z|rar|gz|tgz|bz2|xz|zst|docx|xlsx|pptx|epub|jar|apk|pdf|woff2?)$/i.test(name);
}

export const LEVEL_LABELS: Record<number, string> = { 0: 'store only', 1: 'fastest', 6: 'balanced', 9: 'smallest' };
export const levelLabel = (l: number) => `${l}${LEVEL_LABELS[l] ? ` (${LEVEL_LABELS[l]})` : ''}`;
