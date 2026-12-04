import { describe, it, expect } from 'vitest';
import { escapeText, fold, buildVCard, emptyContact, contactProblems, vcfName, normaliseUrl } from './logic';

describe('vCard 3.0', () => {
  it('escapes text values', () => {
    expect(escapeText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
  });
  it('folds long lines at 75 octets without splitting characters', () => {
    const line = `NOTE:${'x'.repeat(100)}`;
    const folded = fold(line);
    const parts = folded.split('\r\n');
    expect(parts[0]).toHaveLength(75);
    expect(parts[1]).toBe(` ${'x'.repeat(30)}`);
    expect(parts.join('').replace(/^ /gm, '')).toBe(line.slice(0, 75) + ' ' + line.slice(75));
    const multi = fold(`NOTE:${'é'.repeat(40)}`); // 5 + 80 bytes
    const enc = new TextEncoder();
    for (const p of multi.split('\r\n')) expect(enc.encode(p).length).toBeLessThanOrEqual(75);
    expect(multi.split('\r\n').map((p, i) => (i ? p.slice(1) : p)).join('')).toBe(`NOTE:${'é'.repeat(40)}`);
    expect(fold('FN:Short')).toBe('FN:Short');
  });
  it('builds a full card with CRLF line ends', () => {
    const c = { ...emptyContact(), first: 'Ada', last: 'Lovelace', org: 'Analytical, Engines; Ltd', title: 'Mathematician', mobile: '+44 20 7946 0000', email: 'ada@example.com', website: 'example.com', street: '12 St James\'s Square', city: 'London', postcode: 'SW1Y 4JH', country: 'United Kingdom', birthday: '1815-12-10', note: 'Line one\nLine two' };
    expect(buildVCard(c)).toBe([
      'BEGIN:VCARD', 'VERSION:3.0', 'N:Lovelace;Ada;;;', 'FN:Ada Lovelace', 'ORG:Analytical\\, Engines\\; Ltd', 'TITLE:Mathematician',
      'TEL;TYPE=CELL,VOICE:+44 20 7946 0000', 'EMAIL;TYPE=INTERNET,PREF:ada@example.com', 'URL:https://example.com',
      'ADR;TYPE=WORK:;;12 St James\'s Square;London;;SW1Y 4JH;United Kingdom', 'BDAY:1815-12-10', 'NOTE:Line one\\nLine two', 'END:VCARD', '',
    ].join('\r\n'));
  });
  it('uses the organisation when there is no person name', () => {
    expect(buildVCard({ ...emptyContact(), org: 'Riverside Bakery' })).toBe('BEGIN:VCARD\r\nVERSION:3.0\r\nN:;;;;\r\nFN:Riverside Bakery\r\nORG:Riverside Bakery\r\nEND:VCARD\r\n');
  });
  it('checks the inputs', () => {
    expect(contactProblems(emptyContact())).toEqual(['Add a name or an organisation.']);
    expect(contactProblems({ ...emptyContact(), first: 'A', email: 'nope', mobile: 'call me' })).toEqual([
      'The email address does not look right. It should be like name@example.com.',
      'The mobile number should only have digits, spaces and + ( ) - characters.',
    ]);
    expect(vcfName({ ...emptyContact(), first: 'Zoë', last: 'O\'Neil' })).toBe('Zoë-O-Neil.vcf');
    expect(vcfName(emptyContact())).toBe('contact.vcf');
    expect(normaliseUrl('mailto:x@y.z')).toBe('mailto:x@y.z');
  });
});
