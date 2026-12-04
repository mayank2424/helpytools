// Fixtures for the Developer batch group D (qr-code-reader). Run: node scripts/fixtures/dev.d.mjs
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import QRCode from 'qrcode';
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'dev');
mkdirSync(OUT, { recursive: true });
const w = (name, data) => writeFileSync(join(OUT, name), data);

await QRCode.toFile(join(OUT, 'd-qr.png'), 'https://fnrow.com/qr-code-reader', { width: 300, margin: 4, errorCorrectionLevel: 'M' });

prepareZXingModule({ overrides: { wasmBinary: readFileSync('node_modules/zxing-wasm/dist/writer/zxing_writer.wasm') } });
const ean = await writeBarcode('4006381333931', { format: 'EAN13', scale: 3 });
w('d-ean13.png', Buffer.from(await ean.image.arrayBuffer()));
const c128 = await writeBarcode('FNROW-128', { format: 'Code128', scale: 3 });
w('d-code128.png', Buffer.from(await c128.image.arrayBuffer()));

// A plain picture with no code in it: a 64 by 64 grey PNG.
await QRCode.toFile(join(OUT, 'd-blank.png'), ' ', { width: 64, margin: 40, color: { dark: '#ffffffff', light: '#ffffffff' } });
// Random bytes named .png.
w('d-corrupt.png', randomBytes(4096));
console.log('group D fixtures written');
