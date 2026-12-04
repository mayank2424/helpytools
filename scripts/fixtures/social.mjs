// Generates the small fixtures for tests/e2e/social.spec.ts. Run: node scripts/fixtures/social.mjs
import { writeFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'social');
mkdirSync(OUT, { recursive: true });

function png(w, h, px) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** A scene with a sky, ground and a sun, so crops are visibly different. */
function scene(w, h, sunX) {
  const px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const ground = y > h * 0.62;
    let r = ground ? 60 + (x * 80) / w : 120 + (y * 80) / h, g = ground ? 110 : 170 + (y * 50) / h, b = ground ? 50 : 230;
    const d = Math.hypot(x - w * sunX, y - h * 0.35);
    if (d < h * 0.14) { r = 245; g = 190; b = 40; }
    if ((Math.floor(x / 100) + Math.floor(y / 100)) % 2 === 0 && ground) { r *= 0.85; g *= 0.85; }
    px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
  }
  return px;
}

function logo(n) {
  const px = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    const inside = Math.hypot(x - n / 2, y - n / 2) < n * 0.45;
    px[i] = 180; px[i + 1] = 95; px[i + 2] = 6; px[i + 3] = inside ? 255 : 0;
  }
  return px;
}

const toJpeg = (pngPath, jpgPath) => { execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', pngPath, '--out', jpgPath], { stdio: 'ignore' }); };

writeFileSync(join(OUT, 'tmp-photo.png'), png(1600, 1000, scene(1600, 1000, 0.7)));
toJpeg(join(OUT, 'tmp-photo.png'), join(OUT, 'photo.jpg'));
unlinkSync(join(OUT, 'tmp-photo.png'));
writeFileSync(join(OUT, 'tmp-wide.png'), png(3000, 1000, scene(3000, 1000, 0.2)));
toJpeg(join(OUT, 'tmp-wide.png'), join(OUT, 'wide.jpg'));
unlinkSync(join(OUT, 'tmp-wide.png'));
writeFileSync(join(OUT, 'logo.png'), png(200, 200, logo(200)));
// Corrupt files: random bytes with image extensions.
let seed = 7;
const rnd = (n) => Buffer.from(Array.from({ length: n }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255));
writeFileSync(join(OUT, 'corrupt.jpg'), rnd(3000));
writeFileSync(join(OUT, 'corrupt.png'), rnd(3000));
writeFileSync(join(OUT, 'notes.txt'), 'This is a text file, not an image.\n');
console.log('social fixtures written to', OUT);
