import { describe, it, expect } from 'vitest';
import { renderScale, imageName } from './logic';

describe('renderScale', () => {
  it('scales points to pixels at a DPI', () => {
    expect(renderScale(612, 792, 150)).toEqual({ scale: 150 / 72, width: 1275, height: 1650, capped: false });
    expect(renderScale(612, 792, 72)).toEqual({ scale: 1, width: 612, height: 792, capped: false });
  });
  it('caps very large renders', () => {
    const r = renderScale(1191, 1684, 300);
    expect(r.capped).toBe(true);
    expect(r.width * r.height).toBeLessThanOrEqual(16_000_000);
  });
});

describe('imageName', () => {
  it('pads page numbers to sort well', () => {
    expect(imageName('doc', 3, 120, 'jpg')).toBe('doc-p003.jpg');
    expect(imageName('doc', 3, 9, 'png')).toBe('doc-p3.png');
  });
});
