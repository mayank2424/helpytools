import { describe, it, expect } from 'vitest';
import QRCode from 'qrcode';
import { prepareText, colourWarnings, qrColour, friendlyQrError } from './logic';

describe('qr code generator', () => {
  it('prepares text and URLs', () => {
    expect(prepareText('hello\n', 'text')).toBe('hello\n');
    expect(prepareText(' fnrow.com/json-formatter ', 'url')).toBe('https://fnrow.com/json-formatter');
    expect(prepareText('http://a.example', 'url')).toBe('http://a.example');
    expect(() => prepareText('   ', 'text')).toThrow('Enter some text to encode.');
    expect(() => prepareText('not a url', 'url')).toThrow('"not a url" is not a web address.');
    expect(() => prepareText('mailto:x@y.z', 'url')).toThrow('is not a web address');
  });
  it('warns about colours that scan badly', () => {
    expect(colourWarnings('#000000', '#ffffff')).toEqual([]);
    expect(colourWarnings('#999999', '#ffffff')[0]).toBe('Low contrast (2.84:1). Many phone cameras struggle below about 4:1, so test the code before printing it.');
    expect(colourWarnings('#ffffff', '#000000')).toEqual(['The code is lighter than its background (inverted). Some scanner apps cannot read inverted codes.']);
    expect(() => colourWarnings('nope', '#fff')).toThrow('The foreground "nope" is not a colour.');
  });
  it('builds colours and messages for qrcode', () => {
    expect(qrColour('black')).toBe('#000000ff');
    expect(qrColour('#11223344')).toBe('#11223344');
    expect(friendlyQrError(new Error('The amount of data is too big to be stored in a QR Code'))).toMatch(/^This is too much data/);
  });
  it('qrcode picks the expected version', () => {
    const q = QRCode.create('https://fnrow.com', { errorCorrectionLevel: 'M' });
    expect(q.version).toBe(2);
    expect(q.modules.size).toBe(25);
    expect(() => QRCode.create('x'.repeat(3000), { errorCorrectionLevel: 'H' })).toThrow(/too big/);
  });
});
