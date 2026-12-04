import { describe, it, expect } from 'vitest';
import { formatName, fit, isWebAddress, box, unique, type Found } from './logic';

const P = { topLeft: { x: 10.4, y: 20 }, topRight: { x: 110, y: 22 }, bottomRight: { x: 108, y: 121 }, bottomLeft: { x: 9, y: 119.6 } };

describe('qr code reader helpers', () => {
  it('names formats', () => {
    expect(formatName('QRCode')).toBe('QR code');
    expect(formatName('EAN13')).toBe('EAN-13');
    expect(formatName('Code128')).toBe('Code 128');
    expect(formatName('Something')).toBe('Something');
  });
  it('fits big images', () => {
    expect(fit(4800, 3600, 2400)).toEqual({ w: 2400, h: 1800, scale: 0.5 });
    expect(fit(300, 200, 2400)).toEqual({ w: 300, h: 200, scale: 1 });
  });
  it('spots web addresses and boxes positions', () => {
    expect(isWebAddress('https://fnrow.com/x?y=1')).toBe(true);
    expect(isWebAddress('fnrow.com')).toBe(false);
    expect(box(P)).toEqual({ x: 9, y: 20, w: 101, h: 101 });
  });
  it('removes duplicates', () => {
    const f: Found = { text: 'a', format: 'QRCode', position: P };
    expect(unique([f, { ...f }, { ...f, format: 'DataMatrix' }]).length).toBe(2);
  });
});
