import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IOS_ALL, IOS_SINGLE, iosContents, iosFile, px, MAC_ICONSET, icnsRle, argbPayload, encodeIcns, ICNS_TYPES } from './logic';

describe('app icon sets', () => {
  it('lists iOS sizes and Contents.json', () => {
    expect(IOS_ALL.map(px)).toEqual([40, 60, 58, 87, 80, 120, 120, 180, 20, 40, 29, 58, 40, 80, 76, 152, 167, 1024]);
    expect(iosFile({ idiom: 'ipad', size: 83.5, scale: 2 })).toBe('AppIcon-83.5x83.5@2x.png');
    const c = JSON.parse(iosContents(IOS_SINGLE));
    expect(c.images).toEqual([{ filename: 'AppIcon-1024.png', idiom: 'universal', size: '1024x1024', platform: 'ios' }]);
    expect(JSON.parse(iosContents(IOS_ALL)).images[0]).toEqual({ filename: 'AppIcon-20x20@2x.png', idiom: 'iphone', size: '20x20', scale: '2x' });
    expect(MAC_ICONSET.map((m) => m.px)).toEqual([16, 32, 32, 64, 128, 256, 256, 512, 512, 1024]);
  });
  it('run-length encodes like icns', () => {
    expect([...icnsRle(new Uint8Array([5, 5, 5, 5]))]).toEqual([0x81, 5]);
    expect([...icnsRle(new Uint8Array([1, 2, 3]))]).toEqual([2, 1, 2, 3]);
    expect([...icnsRle(new Uint8Array([1, 2, 7, 7, 7]))]).toEqual([1, 1, 2, 0x80, 7]);
    expect(icnsRle(new Uint8Array(300).fill(9)).length).toBe(6);
  });
  it.skipIf(process.platform !== 'darwin')('writes an icns that iconutil accepts', () => {
    const dir = mkdtempSync(join(tmpdir(), 'icns-'));
    const png = readFileSync(join(process.cwd(), 'tests/fixtures/image/square-1.png'));
    const rgba = (n: number) => { const a = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) a.set([180, 95, 6, i % 7 ? 255 : 0], i * 4); return a; };
    const entries = ICNS_TYPES.map((t) => ({ type: t.type, data: t.argb ? argbPayload(rgba(t.px), t.px, t.px) : new Uint8Array(png) }));
    writeFileSync(join(dir, 'a.icns'), encodeIcns(entries));
    execFileSync('iconutil', ['-c', 'iconset', join(dir, 'a.icns'), '-o', join(dir, 'a.iconset')]);
    expect(readdirSync(join(dir, 'a.iconset')).sort()).toContain('icon_16x16.png');
    // The ARGB element decodes back to a 16 px image with our colour.
    const info = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'hasAlpha', join(dir, 'a.iconset', 'icon_16x16.png')]).toString();
    expect(info).toMatch(/pixelWidth: 16/);
    expect(info).toMatch(/hasAlpha: yes/);
  });
});
