import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import exifr from 'exifr';
import { describeFound, stripAny } from './logic';

const fx = (n: string) => new Uint8Array(readFileSync(join(process.cwd(), 'tests/fixtures/image', n)));

describe('remove-exif logic', () => {
  it('describes found metadata with location first', async () => {
    const m = await exifr.parse(fx('gps.jpg'), { gps: true, tiff: true, exif: true });
    const f = describeFound(m);
    expect(f[0]).toEqual({ label: 'Location (GPS)', value: '51.50733, -0.12767', sensitive: true });
    expect(f.find((x) => x.label === 'Camera')!.value).toBe('fnrow Test camera 1');
    expect(f.find((x) => x.label === 'Lens')!.value).toBe('Fixture 50mm F2.8');
    expect(f.find((x) => x.label === 'Date taken')!.value).toBe('2024-05-17 14:32:10');
    expect(describeFound(null)).toEqual([]);
  });
  it('strips every supported format', async () => {
    for (const n of ['gps.jpg', 'gps.png', 'gps.webp', 'gps.heic']) {
      const r = stripAny(fx(n), n);
      expect(r.removed.length, n).toBeGreaterThan(0);
      if (n !== 'gps.webp') expect(await exifr.gps(r.bytes).catch(() => undefined), n).toBeUndefined();
    }
  });
  it('refuses other files with a sentence', () => {
    expect(() => stripAny(fx('photo.gif'), 'photo.gif')).toThrow('photo.gif is not a JPG, PNG, WebP, HEIC or AVIF file');
    expect(() => stripAny(fx('corrupt.jpg'), 'corrupt.jpg')).toThrow('not a JPG');
  });
});
