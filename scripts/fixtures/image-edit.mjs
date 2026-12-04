// Generates tests/fixtures/image-edit: quad.png, a 400 x 300 picture with four flat quarters
// (top left red, top right blue, bottom left green, bottom right white) so edits have known pixels.
// Run: node scripts/fixtures/image-edit.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'image-edit');
mkdirSync(OUT, { recursive: true });

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
function png(w, h, px) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; for (let x = 0; x < w; x++) { const [r, g, b, a] = px(x, y); const o = y * (w * 4 + 1) + 1 + x * 4; raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a; } }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
writeFileSync(join(OUT, 'quad.png'), png(400, 300, (x, y) => (y < 150 ? (x < 200 ? [255, 0, 0, 255] : [0, 0, 255, 255]) : (x < 200 ? [0, 160, 0, 255] : [255, 255, 255, 255]))));
// A small "screenshot": light page with a dark header bar, 600 x 360.
writeFileSync(join(OUT, 'screen.png'), png(600, 360, (x, y) => (y < 48 ? [27, 26, 23, 255] : (x > 40 && x < 300 && y > 90 && y < 110 ? [180, 95, 6, 255] : [251, 249, 244, 255]))));
writeFileSync(join(OUT, 'corrupt.png'), Buffer.from('this is not really a png file, just text with the right name'));
console.log('ok');
