// Generates the small fixtures for the everyday batch e2e tests. Run from the repo root:
//   node scripts/fixtures/everyday.mjs
// Needs bsdtar (macOS tar), ffmpeg and sips. The RAR file is written by hand (RAR 4 format, stored method),
// because no RAR creator is installed; bsdtar lists it to check it is valid.
import { writeFileSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { zipSync, strToU8, gzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'everyday');
mkdirSync(OUT, { recursive: true });
const w = (name, data) => writeFileSync(join(OUT, name), data);

// Deterministic pseudo-random bytes for corrupt files.
function noise(n, seed = 7) { const b = new Uint8Array(n); let s = seed; for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) >>> 0; b[i] = s >>> 24; } return b; }

const files = {
  'hello.txt': 'Hello fnrow\n',
  'docs/readme.md': '# Read me\n\nNested file one.\n',
  'docs/nested/deep.txt': 'Deep inside two folders.\n',
};
// Plain text inputs for the zip tool.
w('alpha.txt', 'Alpha file for the zip test.\n'.repeat(20));
w('beta.csv', 'name,qty\napple,3\npear,5\n');

// sample.zip with nested folders and an explicit folder entry.
w('sample.zip', zipSync({ 'hello.txt': strToU8(files['hello.txt']), 'docs/': new Uint8Array(0), 'docs/readme.md': strToU8(files['docs/readme.md']), 'docs/nested/deep.txt': strToU8(files['docs/nested/deep.txt']) }, { level: 6, mtime: new Date('2026-01-02T03:04:05Z') }));

// Encrypted zip (ZipCrypto) made with the zip command line tool.
const tmp = join(OUT, '_tmp');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(join(tmp, 'docs', 'nested'), { recursive: true });
for (const [p, t] of Object.entries(files)) writeFileSync(join(tmp, p), t);
rmSync(join(OUT, 'locked.zip'), { force: true });
execFileSync('zip', ['-q', '-P', 'secret', join(OUT, 'locked.zip'), 'hello.txt'], { cwd: tmp });

// 7z, tar and tar.gz with bsdtar (libarchive).
for (const [name, args] of [['sample.7z', ['--format', '7zip']], ['sample.tar', ['--format', 'ustar']], ['sample.tar.gz', ['-z', '--format', 'ustar']]]) {
  rmSync(join(OUT, name), { force: true });
  execFileSync('tar', ['-c', ...args, '-f', join(OUT, name), 'hello.txt', 'docs'], { cwd: tmp, env: { ...process.env, COPYFILE_DISABLE: '1' } });
}
// A single gzip file (not a tar).
w('notes.txt.gz', gzipSync(strToU8('Just one gzipped file.\n'), { mtime: new Date('2026-01-02T03:04:05Z') }));

// Hand-written RAR 4 archive, stored (no compression).
function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function rarBlock(type, flags, body) {
  const head = Buffer.alloc(7 + body.length);
  head.writeUInt8(type, 2); head.writeUInt16LE(flags, 3); head.writeUInt16LE(7 + body.length, 5); body.copy(head, 7);
  head.writeUInt16LE(crc32(head.subarray(2)) & 0xffff, 0);
  return head;
}
function rarFile(name, text) {
  const data = Buffer.from(text, 'utf8');
  const nameBuf = Buffer.from(name, 'latin1');
  const body = Buffer.alloc(25 + nameBuf.length);
  body.writeUInt32LE(data.length, 0); // PACK_SIZE
  body.writeUInt32LE(data.length, 4); // UNP_SIZE
  body.writeUInt8(3, 8); // HOST_OS unix
  body.writeUInt32LE(crc32(data), 9);
  body.writeUInt32LE(((2026 - 1980) << 25) | (1 << 21) | (2 << 16) | (3 << 11) | (4 << 5) | 2, 13); // DOS time
  body.writeUInt8(20, 17); // UNP_VER
  body.writeUInt8(0x30, 18); // METHOD store
  body.writeUInt16LE(nameBuf.length, 19);
  body.writeUInt32LE(0o100644, 21); // unix file mode
  nameBuf.copy(body, 25);
  return Buffer.concat([rarBlock(0x74, 0x8000, body), data]);
}
w('sample.rar', Buffer.concat([
  Buffer.from([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00]),
  rarBlock(0x73, 0, Buffer.alloc(6)),
  rarFile('hello.txt', files['hello.txt']),
  rarFile('docs/nested/deep.txt', files['docs/nested/deep.txt']),
  rarBlock(0x7b, 0x4000, Buffer.alloc(0)),
]));

// Corrupt files: random bytes with archive and image extensions.
w('corrupt.zip', noise(2048, 1));
w('corrupt.7z', noise(2048, 2));
w('corrupt.png', noise(512, 3));

// Magic byte samples.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
w('tiny.png', png);
w('holiday.jpg', png); // a PNG that claims to be a JPEG
execFileSync('sips', ['-s', 'format', 'jpeg', join(OUT, 'tiny.png'), '--out', join(OUT, 'tiny.jpg')], { stdio: 'ignore' });
w('tiny.gif', Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.2', '-ar', '8000', join(OUT, 'tone.wav')]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.2', '-ar', '22050', '-b:a', '32k', join(OUT, 'tone.mp3')]);
const pdf = await PDFDocument.create(); pdf.addPage([200, 200]); w('tiny.pdf', await pdf.save({ useObjectStreams: false }));
w('report.docx', zipSync({
  '[Content_Types].xml': strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'),
  'word/document.xml': strToU8('<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>'),
}));
w('book.epub', zipSync({ mimetype: [strToU8('application/epub+zip'), { level: 0 }], 'META-INF/container.xml': strToU8('<container/>') }));
w('random.bin', noise(300, 9));

rmSync(tmp, { recursive: true, force: true });
console.log(execFileSync('tar', ['-tvf', join(OUT, 'sample.rar')]).toString().trim());
console.log('everyday fixtures written to', OUT);
