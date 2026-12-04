/**
 * Identify a file by its first bytes (its "magic number"), not its name. No DOM here.
 * Zip based formats (Word, Excel, EPUB, JAR, APK...) are told apart by the names inside the zip.
 */

export interface Kind {
  /** Short id, e.g. "png". */
  id: string;
  /** Human name, e.g. "PNG image". */
  name: string;
  mime: string;
  /** Extensions this kind normally uses, first is the usual one. */
  exts: string[];
  /** Text formats are a best guess, so a different text extension is not flagged. */
  weak?: boolean;
}

const K = (id: string, name: string, mime: string, exts: string[], weak = false): Kind => ({ id, name, mime, exts, weak });

export const KINDS = {
  png: K('png', 'PNG image', 'image/png', ['png']),
  apng: K('apng', 'Animated PNG image', 'image/apng', ['png', 'apng']),
  jpeg: K('jpeg', 'JPEG image', 'image/jpeg', ['jpg', 'jpeg', 'jpe', 'jfif']),
  gif: K('gif', 'GIF image', 'image/gif', ['gif']),
  webp: K('webp', 'WebP image', 'image/webp', ['webp']),
  bmp: K('bmp', 'BMP image', 'image/bmp', ['bmp', 'dib']),
  ico: K('ico', 'Windows icon', 'image/x-icon', ['ico']),
  cur: K('cur', 'Windows cursor', 'image/x-icon', ['cur']),
  tiff: K('tiff', 'TIFF image', 'image/tiff', ['tif', 'tiff', 'dng', 'nef', 'cr2', 'arw']),
  heic: K('heic', 'HEIC image', 'image/heic', ['heic', 'heif']),
  heif: K('heif', 'HEIF image', 'image/heif', ['heif', 'heic']),
  avif: K('avif', 'AVIF image', 'image/avif', ['avif']),
  jxl: K('jxl', 'JPEG XL image', 'image/jxl', ['jxl']),
  jp2: K('jp2', 'JPEG 2000 image', 'image/jp2', ['jp2', 'j2k', 'jpf']),
  psd: K('psd', 'Photoshop document', 'image/vnd.adobe.photoshop', ['psd', 'psb']),
  icns: K('icns', 'Apple icon', 'image/icns', ['icns']),
  svg: K('svg', 'SVG image', 'image/svg+xml', ['svg'], true),
  pdf: K('pdf', 'PDF document', 'application/pdf', ['pdf', 'ai']),
  ps: K('ps', 'PostScript document', 'application/postscript', ['ps', 'eps']),
  rtf: K('rtf', 'Rich Text document', 'application/rtf', ['rtf']),
  zip: K('zip', 'ZIP archive', 'application/zip', ['zip']),
  docx: K('docx', 'Word document', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ['docx', 'docm', 'dotx']),
  xlsx: K('xlsx', 'Excel workbook', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ['xlsx', 'xlsm', 'xltx']),
  pptx: K('pptx', 'PowerPoint presentation', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ['pptx', 'pptm', 'potx']),
  odt: K('odt', 'OpenDocument text', 'application/vnd.oasis.opendocument.text', ['odt']),
  ods: K('ods', 'OpenDocument spreadsheet', 'application/vnd.oasis.opendocument.spreadsheet', ['ods']),
  odp: K('odp', 'OpenDocument presentation', 'application/vnd.oasis.opendocument.presentation', ['odp']),
  epub: K('epub', 'EPUB ebook', 'application/epub+zip', ['epub']),
  jar: K('jar', 'Java archive', 'application/java-archive', ['jar', 'war', 'ear']),
  apk: K('apk', 'Android app package', 'application/vnd.android.package-archive', ['apk', 'aab']),
  ipa: K('ipa', 'iOS app package', 'application/octet-stream', ['ipa']),
  sevenz: K('7z', '7-Zip archive', 'application/x-7z-compressed', ['7z']),
  rar: K('rar', 'RAR archive', 'application/vnd.rar', ['rar']),
  gzip: K('gzip', 'Gzip compressed file', 'application/gzip', ['gz', 'tgz']),
  bzip2: K('bzip2', 'Bzip2 compressed file', 'application/x-bzip2', ['bz2', 'tbz2', 'tbz']),
  xz: K('xz', 'XZ compressed file', 'application/x-xz', ['xz', 'txz']),
  zstd: K('zstd', 'Zstandard compressed file', 'application/zstd', ['zst']),
  lz4: K('lz4', 'LZ4 compressed file', 'application/x-lz4', ['lz4']),
  compress: K('compress', 'Unix compress file', 'application/x-compress', ['z']),
  tar: K('tar', 'TAR archive', 'application/x-tar', ['tar']),
  cab: K('cab', 'Windows cabinet archive', 'application/vnd.ms-cab-compressed', ['cab']),
  deb: K('deb', 'Debian package', 'application/vnd.debian.binary-package', ['deb']),
  ar: K('ar', 'Unix ar archive', 'application/x-archive', ['a', 'ar', 'lib']),
  dmg: K('dmg', 'Apple disk image', 'application/x-apple-diskimage', ['dmg']),
  iso: K('iso', 'ISO disc image', 'application/x-iso9660-image', ['iso']),
  mp3: K('mp3', 'MP3 audio', 'audio/mpeg', ['mp3']),
  wav: K('wav', 'WAV audio', 'audio/wav', ['wav']),
  flac: K('flac', 'FLAC audio', 'audio/flac', ['flac']),
  ogg: K('ogg', 'Ogg media', 'audio/ogg', ['ogg', 'oga', 'opus', 'ogv', 'spx']),
  aiff: K('aiff', 'AIFF audio', 'audio/aiff', ['aif', 'aiff', 'aifc']),
  midi: K('midi', 'MIDI music', 'audio/midi', ['mid', 'midi']),
  m4a: K('m4a', 'MPEG-4 audio', 'audio/mp4', ['m4a', 'm4b', 'm4r', 'mp4']),
  aac: K('aac', 'AAC audio (ADTS)', 'audio/aac', ['aac']),
  amr: K('amr', 'AMR audio', 'audio/amr', ['amr']),
  mp4: K('mp4', 'MPEG-4 video', 'video/mp4', ['mp4', 'm4v', 'm4a', 'mov']),
  mov: K('mov', 'QuickTime movie', 'video/quicktime', ['mov', 'qt', 'mp4']),
  threegp: K('3gp', '3GPP media', 'video/3gpp', ['3gp', '3g2']),
  webm: K('webm', 'WebM video', 'video/webm', ['webm']),
  mkv: K('mkv', 'Matroska video', 'video/x-matroska', ['mkv', 'mka', 'mks']),
  avi: K('avi', 'AVI video', 'video/x-msvideo', ['avi']),
  flv: K('flv', 'Flash video', 'video/x-flv', ['flv']),
  asf: K('asf', 'Windows Media file', 'video/x-ms-asf', ['wmv', 'wma', 'asf']),
  mpegts: K('mpegts', 'MPEG transport stream', 'video/mp2t', ['ts', 'mts', 'm2ts']),
  mpeg: K('mpeg', 'MPEG program stream', 'video/mpeg', ['mpg', 'mpeg', 'vob']),
  woff: K('woff', 'WOFF web font', 'font/woff', ['woff']),
  woff2: K('woff2', 'WOFF2 web font', 'font/woff2', ['woff2']),
  ttf: K('ttf', 'TrueType font', 'font/ttf', ['ttf', 'ttc']),
  otf: K('otf', 'OpenType font', 'font/otf', ['otf']),
  sqlite: K('sqlite', 'SQLite database', 'application/vnd.sqlite3', ['sqlite', 'sqlite3', 'db']),
  wasm: K('wasm', 'WebAssembly module', 'application/wasm', ['wasm']),
  elf: K('elf', 'Linux executable (ELF)', 'application/x-executable', ['', 'so', 'elf', 'o', 'bin']),
  macho: K('macho', 'Mac executable (Mach-O)', 'application/x-mach-binary', ['', 'dylib', 'bundle', 'o']),
  exe: K('exe', 'Windows executable', 'application/vnd.microsoft.portable-executable', ['exe', 'dll', 'sys', 'scr', 'msi', 'efi']),
  javaclass: K('javaclass', 'Java class file', 'application/java-vm', ['class']),
  cfb: K('cfb', 'Old Office or MSI file (OLE2)', 'application/x-ole-storage', ['doc', 'xls', 'ppt', 'msi', 'msg', 'vsd', 'pub']),
  bplist: K('bplist', 'Binary property list', 'application/x-bplist', ['plist']),
  pem: K('pem', 'PEM certificate or key', 'application/x-pem-file', ['pem', 'crt', 'cer', 'key', 'pub'], true),
  xml: K('xml', 'XML document', 'application/xml', ['xml', 'plist', 'xhtml', 'rss', 'atom', 'xsd', 'xsl', 'gpx', 'kml', 'svg'], true),
  html: K('html', 'HTML page', 'text/html', ['html', 'htm', 'xhtml'], true),
  json: K('json', 'JSON data', 'application/json', ['json', 'geojson', 'jsonl', 'map', 'webmanifest'], true),
  vcard: K('vcard', 'vCard contact', 'text/vcard', ['vcf', 'vcard'], true),
  ics: K('ics', 'iCalendar event', 'text/calendar', ['ics', 'ical'], true),
  shebang: K('shebang', 'Script', 'text/x-script', ['sh', 'py', 'pl', 'rb', 'js', 'command', ''], true),
  text: K('text', 'Plain text', 'text/plain', [], true),
  empty: K('empty', 'Empty file', 'application/octet-stream', [], true),
} as const satisfies Record<string, Kind>;

export type KindId = keyof typeof KINDS;

const ascii = (b: Uint8Array, at: number, s: string) => {
  if (at + s.length > b.length) return false;
  for (let i = 0; i < s.length; i++) if (b[at + i] !== s.charCodeAt(i)) return false;
  return true;
};
const bytes = (b: Uint8Array, at: number, sig: number[]) => at + sig.length <= b.length && sig.every((v, i) => b[at + i] === v);
const u32be = (b: Uint8Array, at: number) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;

/** Read the file names out of a zip's central directory, falling back to the local headers. */
export function zipNames(head: Uint8Array, tail?: Uint8Array): string[] {
  const dec = new TextDecoder();
  const names: string[] = [];
  const buf = tail || head;
  // End of central directory record: PK\x05\x06.
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf[i] === 0x50 && buf[i + 1] === 0x4b && buf[i + 2] === 0x05 && buf[i + 3] === 0x06) {
      const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
      const size = dv.getUint32(i + 12, true);
      let p = i - size;
      if (p < 0) break;
      while (p + 46 <= i && dv.getUint32(p, true) === 0x02014b50) {
        const n = dv.getUint16(p + 28, true); const x = dv.getUint16(p + 30, true); const c = dv.getUint16(p + 32, true);
        names.push(dec.decode(buf.subarray(p + 46, p + 46 + n)));
        p += 46 + n + x + c;
      }
      if (names.length) return names;
      break;
    }
  }
  // Local file headers from the start: PK\x03\x04.
  const dv = new DataView(head.buffer, head.byteOffset, head.byteLength);
  let p = 0;
  while (p + 30 <= head.length && dv.getUint32(p, true) === 0x04034b50) {
    const flags = dv.getUint16(p + 6, true);
    const comp = dv.getUint32(p + 18, true);
    const n = dv.getUint16(p + 26, true); const x = dv.getUint16(p + 28, true);
    names.push(dec.decode(head.subarray(p + 30, p + 30 + n)));
    if (flags & 8) break; // sizes come after the data, can't walk further
    p += 30 + n + x + comp;
  }
  return names;
}

function zipKind(head: Uint8Array, tail?: Uint8Array): Kind {
  // EPUB and OpenDocument store an uncompressed "mimetype" entry first.
  if (ascii(head, 30, 'mimetype')) {
    const mt = new TextDecoder().decode(head.subarray(38, 38 + 80));
    if (mt.startsWith('application/epub+zip')) return KINDS.epub;
    if (mt.startsWith('application/vnd.oasis.opendocument.text')) return KINDS.odt;
    if (mt.startsWith('application/vnd.oasis.opendocument.spreadsheet')) return KINDS.ods;
    if (mt.startsWith('application/vnd.oasis.opendocument.presentation')) return KINDS.odp;
  }
  const names = zipNames(head, tail);
  const has = (p: string) => names.some((n) => n.startsWith(p));
  if (has('word/')) return KINDS.docx;
  if (has('xl/')) return KINDS.xlsx;
  if (has('ppt/')) return KINDS.pptx;
  if (names.includes('AndroidManifest.xml')) return KINDS.apk;
  if (has('Payload/') && names.some((n) => /^Payload\/[^/]+\.app\//.test(n))) return KINDS.ipa;
  if (names.includes('META-INF/MANIFEST.MF') || names.some((n) => n.endsWith('.class'))) return KINDS.jar;
  if (names.includes('mimetype') && has('META-INF/container.xml')) return KINDS.epub;
  return KINDS.zip;
}

function ftypKind(b: Uint8Array): Kind {
  const brand = new TextDecoder().decode(b.subarray(8, 12));
  const size = u32be(b, 0);
  const compat: string[] = [];
  for (let o = 16; o + 4 <= Math.min(size, b.length); o += 4) compat.push(new TextDecoder().decode(b.subarray(o, o + 4)));
  const all = [brand, ...compat];
  if (brand === 'avif' || brand === 'avis') return KINDS.avif;
  if (['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis'].includes(brand)) return KINDS.heic;
  if (['mif1', 'msf1'].includes(brand)) return all.includes('avif') ? KINDS.avif : all.some((x) => x.startsWith('hei')) ? KINDS.heic : KINDS.heif;
  if (brand === 'jp2 ') return KINDS.jp2;
  if (brand === 'qt  ') return KINDS.mov;
  if (brand.startsWith('3g')) return KINDS.threegp;
  if (['M4A ', 'M4B ', 'M4P '].includes(brand)) return KINDS.m4a;
  return KINDS.mp4;
}

function looksText(b: Uint8Array): boolean {
  if (!b.length) return false;
  let i = 0;
  const n = Math.min(b.length, 4096);
  if (bytes(b, 0, [0xef, 0xbb, 0xbf])) i = 3;
  let bad = 0;
  for (; i < n; i++) {
    const c = b[i];
    if (c === 0) return false;
    if (c < 9 || (c > 13 && c < 32 && c !== 27)) bad++;
  }
  if (bad > n * 0.02) return false;
  try { new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(0, n > 4 ? n - 4 : n)); return true; } catch { return false; }
}

function textKind(b: Uint8Array): Kind {
  const t = new TextDecoder().decode(b.subarray(0, 2048)).replace(/^﻿/, '').trimStart();
  const lower = t.slice(0, 512).toLowerCase();
  if (t.startsWith('#!')) return KINDS.shebang;
  if (lower.startsWith('<?xml')) return /<svg[\s>]/.test(lower) ? KINDS.svg : KINDS.xml;
  if (lower.startsWith('<svg')) return KINDS.svg;
  if (lower.startsWith('<!doctype html') || lower.startsWith('<html') || /^<(head|body|meta|title)[\s>]/.test(lower)) return KINDS.html;
  if (t.startsWith('BEGIN:VCARD')) return KINDS.vcard;
  if (t.startsWith('BEGIN:VCALENDAR')) return KINDS.ics;
  if (t.startsWith('-----BEGIN ')) return KINDS.pem;
  if (/^[[{]/.test(t)) {
    const full = new TextDecoder().decode(b);
    try { JSON.parse(full); return KINDS.json; } catch { if (b.length >= 4096 && /^[[{]\s*["[{\d-]/.test(t)) return KINDS.json; }
  }
  return KINDS.text;
}

/**
 * Detect a file's real kind from its first bytes (`head`, ideally 64 KB) and, for zips and disk images,
 * its last bytes (`tail`, up to 64 KB). `size` is the full file size.
 */
export function detect(head: Uint8Array, tail?: Uint8Array, size = head.length): Kind | null {
  const b = head;
  if (size === 0 || b.length === 0) return KINDS.empty;
  if (bytes(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    // acTL before the first IDAT means animated.
    for (let o = 8; o + 8 <= b.length;) {
      const len = u32be(b, o);
      if (ascii(b, o + 4, 'acTL')) return KINDS.apng;
      if (ascii(b, o + 4, 'IDAT')) break;
      o += 12 + len;
    }
    return KINDS.png;
  }
  if (bytes(b, 0, [0xff, 0xd8, 0xff])) return KINDS.jpeg;
  if (ascii(b, 0, 'GIF87a') || ascii(b, 0, 'GIF89a')) return KINDS.gif;
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP')) return KINDS.webp;
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WAVE')) return KINDS.wav;
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'AVI ')) return KINDS.avi;
  if (ascii(b, 0, 'BM') && b.length >= 18 && [12, 40, 52, 56, 64, 108, 124].includes(b[14] | (b[15] << 8))) return KINDS.bmp;
  if (bytes(b, 0, [0, 0, 1, 0]) && b.length > 6 && b[4] + b[5] > 0) return KINDS.ico;
  if (bytes(b, 0, [0, 0, 2, 0]) && b.length > 6 && b[4] + b[5] > 0) return KINDS.cur;
  if (bytes(b, 0, [0x49, 0x49, 0x2a, 0x00]) || bytes(b, 0, [0x4d, 0x4d, 0x00, 0x2a]) || bytes(b, 0, [0x49, 0x49, 0x2b, 0x00]) || bytes(b, 0, [0x4d, 0x4d, 0x00, 0x2b])) return KINDS.tiff;
  if (ascii(b, 4, 'ftyp')) return ftypKind(b);
  if (bytes(b, 0, [0xff, 0x0a]) || bytes(b, 0, [0, 0, 0, 0x0c, 0x4a, 0x58, 0x4c, 0x20, 0x0d, 0x0a, 0x87, 0x0a])) return KINDS.jxl;
  if (bytes(b, 0, [0, 0, 0, 0x0c, 0x6a, 0x50, 0x20, 0x20])) return KINDS.jp2;
  if (ascii(b, 0, '8BPS')) return KINDS.psd;
  if (ascii(b, 0, 'icns')) return KINDS.icns;
  if (ascii(b, 0, '%PDF-')) return KINDS.pdf;
  if (ascii(b, 0, '%!PS') || bytes(b, 0, [0xc5, 0xd0, 0xd3, 0xc6])) return KINDS.ps;
  if (ascii(b, 0, '{\\rtf')) return KINDS.rtf;
  if (bytes(b, 0, [0x50, 0x4b, 0x03, 0x04]) || bytes(b, 0, [0x50, 0x4b, 0x05, 0x06]) || bytes(b, 0, [0x50, 0x4b, 0x07, 0x08])) return zipKind(b, tail);
  if (bytes(b, 0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) return KINDS.sevenz;
  if (ascii(b, 0, 'Rar!\x1a\x07')) return KINDS.rar;
  if (bytes(b, 0, [0x1f, 0x8b])) return KINDS.gzip;
  if (ascii(b, 0, 'BZh') && b[3] >= 0x31 && b[3] <= 0x39) return KINDS.bzip2;
  if (bytes(b, 0, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00])) return KINDS.xz;
  if (bytes(b, 0, [0x28, 0xb5, 0x2f, 0xfd])) return KINDS.zstd;
  if (bytes(b, 0, [0x04, 0x22, 0x4d, 0x18])) return KINDS.lz4;
  if (bytes(b, 0, [0x1f, 0x9d])) return KINDS.compress;
  if (ascii(b, 257, 'ustar')) return KINDS.tar;
  if (ascii(b, 0, 'MSCF')) return KINDS.cab;
  if (ascii(b, 0, '!<arch>\ndebian-binary')) return KINDS.deb;
  if (ascii(b, 0, '!<arch>\n')) return KINDS.ar;
  if (ascii(b, 0, 'ID3')) return KINDS.mp3;
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) {
    // MPEG audio frame sync; layer bits 00 with sync means ADTS AAC.
    return (b[1] & 0x06) === 0 ? KINDS.aac : KINDS.mp3;
  }
  if (ascii(b, 0, 'fLaC')) return KINDS.flac;
  if (ascii(b, 0, 'OggS')) return KINDS.ogg;
  if (ascii(b, 0, 'FORM') && (ascii(b, 8, 'AIFF') || ascii(b, 8, 'AIFC'))) return KINDS.aiff;
  if (ascii(b, 0, 'MThd')) return KINDS.midi;
  if (ascii(b, 0, '#!AMR')) return KINDS.amr;
  if (bytes(b, 0, [0x1a, 0x45, 0xdf, 0xa3])) {
    const s = new TextDecoder('latin1').decode(b.subarray(0, 64));
    return s.includes('webm') ? KINDS.webm : KINDS.mkv;
  }
  if (ascii(b, 0, 'FLV\x01')) return KINDS.flv;
  if (bytes(b, 0, [0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11])) return KINDS.asf;
  if (b[0] === 0x47 && b.length > 376 && b[188] === 0x47 && b[376] === 0x47) return KINDS.mpegts;
  if (bytes(b, 0, [0, 0, 1, 0xba])) return KINDS.mpeg;
  if (ascii(b, 0, 'wOFF')) return KINDS.woff;
  if (ascii(b, 0, 'wOF2')) return KINDS.woff2;
  if (bytes(b, 0, [0, 1, 0, 0, 0]) || ascii(b, 0, 'true') || ascii(b, 0, 'ttcf')) return KINDS.ttf;
  if (ascii(b, 0, 'OTTO')) return KINDS.otf;
  if (ascii(b, 0, 'SQLite format 3\0')) return KINDS.sqlite;
  if (bytes(b, 0, [0, 0x61, 0x73, 0x6d])) return KINDS.wasm;
  if (bytes(b, 0, [0x7f, 0x45, 0x4c, 0x46])) return KINDS.elf;
  if (bytes(b, 0, [0xfe, 0xed, 0xfa, 0xce]) || bytes(b, 0, [0xfe, 0xed, 0xfa, 0xcf]) || bytes(b, 0, [0xce, 0xfa, 0xed, 0xfe]) || bytes(b, 0, [0xcf, 0xfa, 0xed, 0xfe])) return KINDS.macho;
  if (bytes(b, 0, [0xca, 0xfe, 0xba, 0xbe])) {
    // Universal Mach-O stores a small architecture count here; Java class files store version 45 or more.
    return u32be(b, 4) < 30 ? KINDS.macho : KINDS.javaclass;
  }
  if (ascii(b, 0, 'MZ')) return KINDS.exe;
  if (bytes(b, 0, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return KINDS.cfb;
  if (ascii(b, 0, 'bplist0')) return KINDS.bplist;
  if (ascii(b, 0x8001, 'CD001') || ascii(b, 0x8801, 'CD001') || ascii(b, 0x9001, 'CD001')) return KINDS.iso;
  if (tail && tail.length >= 512 && ascii(tail, tail.length - 512, 'koly')) return KINDS.dmg;
  if (looksText(b)) return textKind(b);
  return null;
}

export interface Verdict {
  kind: Kind | null;
  ext: string;
  /** True when the name's extension does not fit the detected kind. */
  mismatch: boolean;
  /** Plain sentence for the user. */
  message: string;
}

const extOf = (name: string) => { const i = name.lastIndexOf('.'); return i > 0 ? name.slice(i + 1).toLowerCase() : ''; };

export function verdict(name: string, kind: Kind | null): Verdict {
  const ext = extOf(name);
  if (!kind) return { kind, ext, mismatch: false, message: 'Not recognised. It may be a raw data file or a format this tool does not know.' };
  if (kind.id === 'empty') return { kind, ext, mismatch: false, message: 'The file is empty (0 bytes).' };
  if (kind.weak) return { kind, ext, mismatch: false, message: kind.exts.length && ext && !kind.exts.includes(ext) ? `Looks like ${kind.name.toLowerCase()}. Text formats are a best guess.` : `Looks like ${kind.name.toLowerCase()}.` };
  if (!ext) return { kind, ext, mismatch: kind.exts[0] !== '', message: kind.exts[0] ? `No extension. It is a ${kind.name}, usually .${kind.exts[0]}.` : `It is a ${kind.name}.` };
  if (kind.exts.includes(ext)) return { kind, ext, mismatch: false, message: `The .${ext} extension is right.` };
  return { kind, ext, mismatch: true, message: `Named .${ext}, but it is really a ${kind.name}${kind.exts[0] ? ` (.${kind.exts[0]})` : ''}.` };
}

/** "holiday.jpg" + png kind -> "holiday.png". */
export function fixedName(name: string, kind: Kind): string {
  const ext = kind.exts.find(Boolean);
  if (!ext) return name;
  const i = name.lastIndexOf('.');
  return `${i > 0 ? name.slice(0, i) : name}.${ext}`;
}

export const hex = (b: Uint8Array, n = 16) => Array.from(b.subarray(0, n), (x) => x.toString(16).padStart(2, '0').toUpperCase()).join(' ');
