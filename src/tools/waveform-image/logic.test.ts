import { describe, it, expect } from 'vitest';
import { bars, layout, outlinePath, toSvg } from './logic';

const cols = new Float32Array([-0.5, 0.5, -0.25, 0.25, 0, 0, -1, 1]);

describe('waveform image geometry', () => {
  it('lays out with and without text', () => {
    const a = layout(1200, 630, false);
    expect(a.wave).toEqual({ x: 44, y: 44, w: 1112, h: 542 });
    const b = layout(1200, 630, true);
    expect(b.title).not.toBeNull();
    expect(b.wave.h).toBeLessThan(a.wave.h);
  });
  it('builds bars scaled to the loudest column', () => {
    const r = bars(cols, { x: 0, y: 0, w: 70, h: 100 }, 10, 10);
    expect(r.length).toBe(4);
    expect(r[0]).toEqual({ x: 0, y: 25, w: 10, h: 50 });
    expect(r[2].h).toBe(10); // silence keeps a minimal bar
    expect(r[3]).toEqual({ x: 60, y: 0, w: 10, h: 100 });
  });
  it('writes a closed outline path', () => {
    const d = outlinePath(cols, { x: 0, y: 0, w: 30, h: 100 }, true);
    expect(d.startsWith('M0.0,25.0L10.0,37.5')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
  });
  it('writes SVG with escaped text', () => {
    const svg = toSvg(cols, { w: 400, h: 200, theme: 'paper', style: 'bars', barW: 4, gap: 2, title: 'A & B <1>', caption: '0:02', showText: true });
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"')).toBe(true);
    expect(svg).toContain('A &amp; B &lt;1&gt;');
    expect(svg).toContain('helpytools.site');
  });
});
