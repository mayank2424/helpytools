/** File helpers shared by every tool. */

export function extOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i + 1).toLowerCase() : '';
}

export function baseName(name: string): string {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(0, i) : name;
}

/** "photo.heic" + "jpg" -> "photo.jpg"; keeps a suffix if given: ("a.pdf","pdf","-merged") -> "a-merged.pdf". */
export function renameExt(name: string, ext: string, suffix = ''): string {
  return `${baseName(name)}${suffix}.${ext.replace(/^\./, '')}`;
}

const EXT_MIME: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif',
  gif: 'image/gif', bmp: 'image/bmp', ico: 'image/x-icon', svg: 'image/svg+xml', heic: 'image/heic', heif: 'image/heif',
  jxl: 'image/jxl', tif: 'image/tiff', tiff: 'image/tiff', icns: 'image/icns',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', avi: 'video/x-msvideo',
  wmv: 'video/x-ms-wmv', flv: 'video/x-flv', '3gp': 'video/3gpp',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', m4r: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg',
  opus: 'audio/ogg', flac: 'audio/flac', aiff: 'audio/aiff', aif: 'audio/aiff',
  txt: 'text/plain', md: 'text/markdown', markdown: 'text/markdown', csv: 'text/csv', tsv: 'text/tab-separated-values',
  json: 'application/json', yaml: 'application/yaml', yml: 'application/yaml', toml: 'application/toml', xml: 'application/xml',
  html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', ts: 'text/plain',
  sql: 'application/sql', env: 'text/plain', srt: 'application/x-subrip', vtt: 'text/vtt', ics: 'text/calendar', vcf: 'text/vcard',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed', tar: 'application/x-tar',
  gz: 'application/gzip', plist: 'application/x-plist', jsonl: 'application/jsonl',
};

export function mimeOf(file: { name: string; type?: string }): string {
  const ext = extOf(file.name);
  return EXT_MIME[ext] || file.type || 'application/octet-stream';
}

export function mimeForExt(ext: string): string {
  return EXT_MIME[ext.replace(/^\./, '').toLowerCase()] || 'application/octet-stream';
}

/**
 * Does a file match an accept list? Entries are mime types ("application/pdf"), wildcards ("image/*")
 * or extensions (".heic"). Extension wins over a missing or generic browser mime type.
 */
export function matchesAccept(file: { name: string; type?: string }, accepts: string[] | undefined): boolean {
  if (!accepts || accepts.length === 0) return true;
  const mime = mimeOf(file);
  const ext = `.${extOf(file.name)}`;
  return accepts.some((a) => {
    const x = a.toLowerCase();
    if (x.startsWith('.')) return x === ext;
    if (x.endsWith('/*')) return mime.startsWith(x.slice(0, -1));
    return x === mime;
  });
}

/** The accept attribute for an <input type=file>. */
export const acceptAttr = (accepts?: string[]) => (accepts && accepts.length ? accepts.join(',') : '');

/** Make a File with the right mime type from bytes. */
export function makeFile(data: BlobPart | BlobPart[], name: string, type?: string): File {
  const parts = Array.isArray(data) ? data : [data];
  return new File(parts, name, { type: type || mimeForExt(extOf(name)) });
}

/** Open the system file picker. Resolves with [] if the user cancels. */
export function pickFiles(opts: { accept?: string[]; multiple?: boolean; directory?: boolean } = {}): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = acceptAttr(opts.accept);
    input.multiple = !!opts.multiple;
    if (opts.directory) (input as HTMLInputElement & { webkitdirectory: boolean }).webkitdirectory = true;
    input.style.display = 'none';
    let settled = false;
    const done = (files: File[]) => { if (!settled) { settled = true; input.remove(); resolve(files); } };
    input.addEventListener('change', () => done(Array.from(input.files || [])));
    input.addEventListener('cancel', () => done([]));
    document.body.appendChild(input);
    input.click();
  });
}

export async function readText(file: Blob): Promise<string> {
  return await file.text();
}

export async function readBytes(file: Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

/** Unique names inside a zip: a.png, a (2).png, ... */
export function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const k = n.toLowerCase();
    const c = seen.get(k) || 0;
    seen.set(k, c + 1);
    if (!c) return n;
    const b = baseName(n);
    const e = extOf(n);
    return e ? `${b} (${c + 1}).${e}` : `${n} (${c + 1})`;
  });
}
