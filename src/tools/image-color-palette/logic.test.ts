import { describe, it, expect } from 'vitest';
import { kmeans, samplePixels, hex, hsl, hslText, rgbText, exportAs, isLight, type RGB } from './logic';

describe('palette', () => {
  it('finds the two colours of a two-colour image with their shares', () => {
    const px: RGB[] = [...Array(300).fill([255, 0, 0]), ...Array(100).fill([0, 0, 255])];
    const sw = kmeans(px, 2);
    expect(sw.map((s) => hex(s.rgb))).toEqual(['#ff0000', '#0000ff']);
    expect(sw.map((s) => s.share)).toEqual([0.75, 0.25]);
  });
  it('is deterministic and never returns more colours than exist', () => {
    const px: RGB[] = Array.from({ length: 500 }, (_, i) => [i % 256, (i * 7) % 256, (i * 13) % 256]);
    expect(kmeans(px, 5)).toEqual(kmeans(px, 5));
    expect(kmeans([[1, 2, 3]], 6)).toHaveLength(1);
  });
  it('skips transparent pixels', () => {
    expect(samplePixels(new Uint8Array([1, 2, 3, 255, 9, 9, 9, 0]))).toEqual([[1, 2, 3]]);
  });
  it('formats colours', () => {
    expect(hex([180, 95, 6])).toBe('#b45f06');
    expect(rgbText([180, 95, 6])).toBe('rgb(180, 95, 6)');
    expect(hsl([255, 0, 0])).toEqual([0, 100, 50]);
    expect(hslText([180, 95, 6])).toBe('hsl(31, 94%, 36%)');
    expect(isLight([243, 239, 230])).toBe(true);
    expect(isLight([27, 26, 23])).toBe(false);
  });
  it('exports CSS, Tailwind and JSON', () => {
    const sw = [{ rgb: [255, 0, 0] as RGB, share: 0.75 }, { rgb: [0, 0, 255] as RGB, share: 0.25 }];
    expect(exportAs('css', sw)).toBe(':root {\n  --palette-100: #ff0000;\n  --palette-200: #0000ff;\n}\n');
    expect(exportAs('tailwind', sw)).toContain("100: '#ff0000',");
    expect(JSON.parse(exportAs('json', sw))[1]).toEqual({ hex: '#0000ff', rgb: [0, 0, 255], hsl: [240, 100, 50], share: 25 });
  });
});
