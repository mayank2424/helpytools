// Generates the image fixtures in tests/fixtures/image. Needs macOS (sips), ffmpeg and the installed Playwright.
// Run: node scripts/fixtures/image.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const piexif = require('piexifjs');
const OUT = join(process.cwd(), 'tests', 'fixtures', 'image');
mkdirSync(OUT, { recursive: true });
const p = (n) => join(OUT, n);
const ff = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const sips = (...args) => execFileSync('sips', args, { stdio: 'pipe' });

// Base photo-like test pattern, 640x480.
ff('-f', 'lavfi', '-i', 'testsrc2=size=640x480:rate=1', '-frames:v', '1', p('photo.png'));
ff('-i', p('photo.png'), '-q:v', '3', p('photo.jpg'));
// ffmpeg here has no WebP encoder, so Chromium's canvas makes the WebP.
{
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const b64 = readFileSync(p('photo.png')).toString('base64');
  const out = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.8).split(',')[1];
  }, `data:image/png;base64,${b64}`);
  writeFileSync(p('photo.webp'), Buffer.from(out, 'base64'));
  await browser.close();
}
sips('-s', 'format', 'heic', p('photo.jpg'), '--out', p('photo.heic'));
sips('-s', 'format', 'tiff', p('photo.png'), '--out', p('photo.tiff'));
sips('-s', 'format', 'bmp', p('photo.png'), '--out', p('photo.bmp'));
// A second, different picture for compare and collage tests.
ff('-f', 'lavfi', '-i', 'testsrc=size=640x480:rate=1', '-frames:v', '1', p('photo2.png'));
// Small square images for GIF, sprite sheet and collage.
const colours = ['0xB45F06', '0x2F6B3A', '0x1B1A17', '0xA2261B'];
colours.forEach((c, i) => ff('-f', 'lavfi', '-i', `color=c=${c}:size=64x64`, '-frames:v', '1', p(`square-${i + 1}.png`)));
ff('-f', 'lavfi', '-i', 'testsrc2=size=160x120:rate=1', '-frames:v', '1', p('tiny.png'));
// GIF (single frame).
ff('-i', p('photo.png'), '-vf', 'scale=320:-1', p('photo.gif'));
// Transparent PNG: a disc on a transparent background.
ff('-f', 'lavfi', '-i', 'color=c=0x2F6B3A@1.0:size=256x256,format=rgba,geq=r=47:g=107:b=58:a=if(lt(hypot(X-128\\,Y-128)\\,100)\\,255\\,0)', '-frames:v', '1', p('transparent.png'));
// A square logo for app icons and favicons, 1024x1024.
ff('-f', 'lavfi', '-i', 'color=c=0x1B1A17:size=1024x1024,format=rgb24,geq=r=if(lt(hypot(X-512\\,Y-512)\\,300)\\,233\\,27):g=if(lt(hypot(X-512\\,Y-512)\\,300)\\,162\\,26):b=if(lt(hypot(X-512\\,Y-512)\\,300)\\,59\\,23)', '-frames:v', '1', p('icon.png'));

// JPEG with GPS and camera EXIF, written with piexifjs.
{
  const jpg = readFileSync(p('photo.jpg')).toString('binary');
  const zeroth = { [piexif.ImageIFD.Make]: 'fnrow', [piexif.ImageIFD.Model]: 'Test camera 1', [piexif.ImageIFD.Orientation]: 1, [piexif.ImageIFD.Software]: 'fixture' };
  const exif = {
    [piexif.ExifIFD.DateTimeOriginal]: '2024:05:17 14:32:10', [piexif.ExifIFD.FNumber]: [28, 10], [piexif.ExifIFD.ExposureTime]: [1, 250],
    [piexif.ExifIFD.ISOSpeedRatings]: 200, [piexif.ExifIFD.FocalLength]: [50, 1], [piexif.ExifIFD.LensModel]: 'Fixture 50mm F2.8',
  };
  // 51 deg 30 min 26.4 s N, 0 deg 7 min 39.6 s W (central London).
  const gps = {
    [piexif.GPSIFD.GPSLatitudeRef]: 'N', [piexif.GPSIFD.GPSLatitude]: [[51, 1], [30, 1], [264, 10]],
    [piexif.GPSIFD.GPSLongitudeRef]: 'W', [piexif.GPSIFD.GPSLongitude]: [[0, 1], [7, 1], [396, 10]],
    [piexif.GPSIFD.GPSAltitudeRef]: 0, [piexif.GPSIFD.GPSAltitude]: [35, 1],
  };
  const bytes = piexif.dump({ '0th': zeroth, Exif: exif, GPS: gps });
  writeFileSync(p('gps.jpg'), Buffer.from(piexif.insert(bytes, jpg), 'binary'));
  // Orientation 6 (rotate 90 CW to display): stored 640x480, shown 480x640.
  const rot = piexif.dump({ '0th': { [piexif.ImageIFD.Orientation]: 6 } });
  writeFileSync(p('rotated.jpg'), Buffer.from(piexif.insert(rot, jpg), 'binary'));
}
// PNG with a text chunk and a WebP with EXIF, built from the GPS JPEG by sips (keeps metadata where it can).
sips('-s', 'format', 'png', p('gps.jpg'), '--out', p('gps.png'));
sips('-s', 'format', 'heic', p('gps.jpg'), '--out', p('gps.heic'));
{
  // Add a tEXt chunk to gps.png so there is always something to remove.
  const png = readFileSync(p('gps.png'));
  const crc = (buf) => { let c, crcTable = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; } let x = 0xffffffff; for (const b of buf) x = crcTable[(x ^ b) & 0xff] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const data = Buffer.from('Comment\0Shot near the river');
  const type = Buffer.from('tEXt');
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(Buffer.concat([type, data])));
  const at = 33; // after IHDR
  writeFileSync(p('gps.png'), Buffer.concat([png.subarray(0, at), len, type, data, c, png.subarray(at)]));
}
{
  // WebP with an EXIF chunk (VP8X container), made by hand from the plain WebP.
  const webp = readFileSync(p('photo.webp'));
  const exifTiff = Buffer.from(piexif.dump({ '0th': { [piexif.ImageIFD.Make]: 'fnrow' }, GPS: { [piexif.GPSIFD.GPSLatitudeRef]: 'N', [piexif.GPSIFD.GPSLatitude]: [[51, 1], [30, 1], [264, 10]], [piexif.GPSIFD.GPSLongitudeRef]: 'W', [piexif.GPSIFD.GPSLongitude]: [[0, 1], [7, 1], [396, 10]] } }), 'binary').subarray(6); // drop "Exif\0\0"
  const chunk = (fourcc, data) => { const h = Buffer.alloc(8); h.write(fourcc, 0, 'ascii'); h.writeUInt32LE(data.length, 4); return Buffer.concat([h, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]); };
  let body;
  if (webp.subarray(12, 16).toString() === 'VP8X') {
    // Already extended (Chromium adds an ICC profile): set the EXIF flag and append the chunk.
    const rest = Buffer.from(webp.subarray(12));
    rest[8] |= 0x08;
    body = Buffer.concat([Buffer.from('WEBP'), rest, chunk('EXIF', exifTiff)]);
  } else {
    const inner = webp.subarray(12);
    const d = inner.subarray(8);
    let w, hgt;
    if (inner.subarray(0, 4).toString() === 'VP8 ') { w = d.readUInt16LE(6) & 0x3fff; hgt = d.readUInt16LE(8) & 0x3fff; }
    else { const b = d.readUInt32LE(1); w = (b & 0x3fff) + 1; hgt = ((b >> 14) & 0x3fff) + 1; }
    const vp8x = Buffer.alloc(10); vp8x[0] = 0x08;
    vp8x.writeUIntLE(w - 1, 4, 3); vp8x.writeUIntLE(hgt - 1, 7, 3);
    body = Buffer.concat([Buffer.from('WEBP'), chunk('VP8X', vp8x), inner, chunk('EXIF', exifTiff)]);
  }
  const head = Buffer.alloc(8); head.write('RIFF', 0, 'ascii'); head.writeUInt32LE(body.length, 4);
  writeFileSync(p('gps.webp'), Buffer.concat([head, body]));
}

// SVGs.
writeFileSync(p('logo.svg'), `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: hand written fixture -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="120" height="80" viewBox="0 0 120 80">
  <metadata>fixture metadata</metadata>
  <g id="layer_1">
    <rect x="0" y="0" width="120" height="80" fill="#ffffff"/>
    <rect x="10.000000" y="10.000000" width="100.000000" height="60.000000" rx="8" fill="#B45F06" stroke="none"/>
    <circle cx="60" cy="40" r="20.0000" fill="#1B1A17"/>
  </g>
</svg>
`);
writeFileSync(p('viewbox-only.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 32"><rect width="64" height="32" fill="#2F6B3A"/></svg>\n');

// Text image for OCR, rendered by Chromium.
{
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 260 }, deviceScaleFactor: 1 });
  await page.setContent('<body style="margin:0;background:#fff"><div style="padding:40px;font:600 44px/1.4 Helvetica,Arial,sans-serif;color:#111">The quick brown fox<br>jumps over 12 lazy dogs</div></body>');
  await page.screenshot({ path: p('text.png') });
  await browser.close();
}

// Corrupt files: random bytes with the right extension.
let seed = 42;
const rnd = (n) => Buffer.from(Array.from({ length: n }, () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed & 0xff; }));
for (const ext of ['jpg', 'png', 'webp', 'heic', 'gif', 'svg', 'tiff']) writeFileSync(p(`corrupt.${ext}`), rnd(2048));
// A truncated real JPEG (header is valid, data is cut).
writeFileSync(p('truncated.jpg'), readFileSync(p('photo.jpg')).subarray(0, 600));
writeFileSync(p('not-an-image.txt'), 'This is plain text, not a picture.\n');

for (const f of ['photo.heic', 'gps.heic']) if (!existsSync(p(f))) throw new Error(`sips did not write ${f}`);
rmSync(join(OUT, '.DS_Store'), { force: true });
console.log('image fixtures written to', OUT);
