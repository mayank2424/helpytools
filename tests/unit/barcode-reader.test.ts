/** The barcodes the generator makes are read back by a real reader (ZXing), so a wrong pattern cannot slip through. */
import { it, expect } from 'vitest';
import { readBarcodes } from 'zxing-wasm/reader';
import { encode } from '../../src/tools/barcode-generator/logic';

function image(modules: string, scale = 3, height = 60, quiet = 12) {
  const w = (modules.length + quiet * 2) * scale, h = height;
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let m = 0; m < modules.length; m++) if (modules[m] === '1') for (let x = (m + quiet) * scale; x < (m + quiet + 1) * scale; x++) for (let y = 4; y < h - 4; y++) { const i = (y * w + x) * 4; data[i] = data[i + 1] = data[i + 2] = 0; }
  return { data, width: w, height: h, colorSpace: 'srgb' } as unknown as ImageData;
}
it('real reader decodes what the generator makes', async () => {
  const cases: [Parameters<typeof encode>[0], string, string][] = [
    ['code128', 'PJJ123C', 'PJJ123C'], ['code128', 'Hello, World! 42', 'Hello, World! 42'], ['code128', '123456', '123456'], ['code128', 'AB123456CD', 'AB123456CD'],
    ['code128', '12345', '12345'], ['code128', 'X1234567Y', 'X1234567Y'], ['code128', 'helpytools.site/for', 'helpytools.site/for'], ['code128', '00012345678905', '00012345678905'],
    ['ean13', '400638133393', '4006381333931'], ['ean13', '9780306406157', '9780306406157'], ['upca', '03600029145', '036000291452'],
  ];
  for (const [kind, input, want] of cases) {
    const b = encode(kind, input);
    const res = await readBarcodes(image(b.modules), { formats: kind === 'code128' ? ['Code128'] : ['EAN-13', 'UPC-A'], tryHarder: true });
    const got = res[0]?.text;
    expect(got === want || got === `0${want}`, `${kind} ${input} read as ${got}`).toBe(true);
  }
}, 60000);
