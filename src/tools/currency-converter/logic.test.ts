import { describe, it, expect } from 'vitest';
import { parseEcbXml, convert, crossRate, formatAmount, formatRate, parseAmount, formatEcbDate, ageInDays } from './logic';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref">
	<gesmes:subject>Reference rates</gesmes:subject>
	<gesmes:Sender><gesmes:name>European Central Bank</gesmes:name></gesmes:Sender>
	<Cube>
		<Cube time='2026-12-02'>
			<Cube currency='USD' rate='1.0856'/>
			<Cube currency='JPY' rate='175.17'/>
			<Cube currency='GBP' rate='0.83385'/>
			<Cube currency='CHF' rate='0.9223'/>
			<Cube currency='INR' rate='100.9490'/>
		</Cube>
	</Cube>
</gesmes:Envelope>`;

describe('parseEcbXml', () => {
  it('reads the date and rates, adding EUR', () => {
    const r = parseEcbXml(XML);
    expect(r.date).toBe('2026-12-02');
    expect(r.rates).toEqual({ EUR: 1, USD: 1.0856, JPY: 175.17, GBP: 0.83385, CHF: 0.9223, INR: 100.949 });
  });
  it('rejects files that are not ECB rates', () => {
    expect(() => parseEcbXml('<html>Not found</html>')).toThrow('The exchange rate file could not be read.');
    expect(() => parseEcbXml(XML.replace("time='2026-12-02'", ''))).toThrow();
  });
});

describe('convert', () => {
  const { rates } = parseEcbXml(XML);
  it('converts from and to EUR directly', () => {
    expect(convert(100, 'EUR', 'USD', rates)).toBeCloseTo(108.56, 10);
    expect(convert(108.56, 'USD', 'EUR', rates)).toBeCloseTo(100, 10);
  });
  it('cross rates go via EUR', () => {
    expect(convert(100, 'USD', 'INR', rates)).toBeCloseTo((100 / 1.0856) * 100.949, 10);
    expect(formatAmount(convert(100, 'USD', 'INR', rates))).toBe('9,298.91');
    expect(formatAmount(convert(1000, 'GBP', 'JPY', rates))).toBe('210,073.75');
    expect(formatRate(crossRate('USD', 'JPY', rates))).toBe('161.36');
    expect(formatRate(crossRate('JPY', 'USD', rates))).toBe('0.00619741');
  });
  it('same currency is unchanged, unknown codes throw', () => {
    expect(convert(42, 'USD', 'USD', rates)).toBe(42);
    expect(() => convert(1, 'USD', 'XYZ', rates)).toThrow('No reference rate for XYZ.');
  });
});

describe('formatting and parsing', () => {
  it('formats amounts and rates', () => {
    expect(formatAmount(1234.5)).toBe('1,234.50');
    expect(formatAmount(0.005)).toBe('0.01');
    expect(formatRate(1.0856)).toBe('1.0856');
    expect(formatRate(0.83385)).toBe('0.833850');
    expect(formatRate(0.0091)).toBe('0.00910000');
  });
  it('parses typed amounts', () => {
    expect(parseAmount('1,234.50')).toBe(1234.5);
    expect(parseAmount(' 100 ')).toBe(100);
    expect(parseAmount('.5')).toBe(0.5);
    expect(parseAmount('12.')).toBe(12);
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('1.2.3')).toBeNull();
    expect(parseAmount('-5')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });
  it('dates', () => {
    expect(formatEcbDate('2026-12-02')).toBe('2 December 2026');
    expect(ageInDays('2026-12-02', new Date(2026, 11, 5, 9))).toBe(3);
  });
});
