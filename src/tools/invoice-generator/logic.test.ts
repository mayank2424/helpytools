import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { parseScaled, divRound, computeTotals, formatAmount, formatMoney, formatQty, nextInvoiceNumber, invoiceFileName, currencyByCode } from './logic';
import { woffToSfnt } from './woff';
import { buildInvoicePdf, prettyDate } from './pdf';

describe('invoice maths', () => {
  it('parses decimals exactly with half up rounding', () => {
    expect(parseScaled('1,234.5', 2)).toBe(123450);
    expect(parseScaled('.75', 2)).toBe(75);
    expect(parseScaled('1.005', 2)).toBe(101);
    expect(parseScaled('1.004', 2)).toBe(100);
    expect(parseScaled('2.5', 3)).toBe(2500);
    expect(parseScaled('', 2)).toBe(0);
    expect(parseScaled('12a', 2)).toBe(null);
    expect(parseScaled('-3', 2)).toBe(null);
    expect(parseScaled('.', 2)).toBe(null);
  });
  it('rounds half up in integer division', () => {
    expect(divRound(5, 2)).toBe(3);
    expect(divRound(4, 2)).toBe(2);
    expect(divRound(14999, 10000)).toBe(1);
    expect(divRound(15000, 10000)).toBe(2);
  });
  it('computes the example invoice exactly', () => {
    const t = computeTotals({
      items: [{ description: 'Brand', qty: '1', price: '1200' }, { description: 'Web', qty: '5', price: '240' }, { description: 'Hours', qty: '2.5', price: '60' }],
      decimals: 2, discountType: 'percent', discount: '10', taxPct: '20',
    });
    expect(t.lines.map((l) => l.amountMinor)).toEqual([120000, 120000, 15000]);
    expect(t.subtotal).toBe(255000);
    expect(t.discount).toBe(25500);
    expect(t.taxable).toBe(229500);
    expect(t.tax).toBe(45900);
    expect(t.total).toBe(275400);
    expect(t.problems).toEqual([]);
  });
  it('rounds each line and the tax to the cent', () => {
    const t = computeTotals({ items: [{ description: 'a', qty: '3', price: '0.335' }, { description: 'b', qty: '0.333', price: '10' }], decimals: 2, discountType: 'amount', discount: '0', taxPct: '8.875' });
    expect(t.lines.map((l) => l.amountMinor)).toEqual([102, 333]); // 3 x 0.34 = 1.02, 0.333 x 10 = 3.33
    expect(t.subtotal).toBe(435);
    expect(t.tax).toBe(39); // 4.35 x 8.875% = 0.38606 -> 0.39
    expect(t.total).toBe(474);
  });
  it('caps a fixed discount at the subtotal and handles zero decimal currencies', () => {
    const t = computeTotals({ items: [{ description: 'x', qty: '2', price: '1500' }], decimals: 0, discountType: 'amount', discount: '5000', taxPct: '10' });
    expect(t.subtotal).toBe(3000);
    expect(t.discount).toBe(3000);
    expect(t.total).toBe(0);
  });
  it('skips blank lines and reports bad input in plain words', () => {
    const t = computeTotals({ items: [{ description: '', qty: '', price: '' }, { description: 'x', qty: 'two', price: '5' }], decimals: 2, discountType: 'percent', discount: '150', taxPct: 'abc' });
    expect(t.lines).toEqual([]);
    expect(t.problems).toEqual([
      'Line 2: the quantity should be a number, like 2 or 1.5.',
      'A discount can not be more than 100%.',
      'The tax rate should be a percentage, like 18 or 8.875.',
    ]);
  });
  it('formats money and quantities', () => {
    expect(formatAmount(123456789, 2)).toBe('1,234,567.89');
    expect(formatAmount(5, 2)).toBe('0.05');
    expect(formatAmount(1500, 0)).toBe('1,500');
    expect(formatMoney(275400, currencyByCode('GBP'))).toBe('£2,754.00');
    expect(formatMoney(120050, currencyByCode('INR'))).toBe('₹1,200.50');
    expect(formatMoney(-500, currencyByCode('USD'))).toBe('-$5.00');
    expect(formatMoney(100, currencyByCode('XYZ'))).toBe('XYZ 1.00');
    expect(formatQty(2500)).toBe('2.5');
    expect(formatQty(3000)).toBe('3');
    expect(formatQty(125)).toBe('0.125');
  });
  it('suggests the next invoice number', () => {
    expect(nextInvoiceNumber('INV-0041')).toBe('INV-0042');
    expect(nextInvoiceNumber('INV-0999')).toBe('INV-1000');
    expect(nextInvoiceNumber('2026/9')).toBe('2026/10');
    expect(nextInvoiceNumber('A7-final')).toBe('A8-final');
    expect(nextInvoiceNumber('Draft')).toBe('Draft-2');
    expect(nextInvoiceNumber('')).toBe('INV-0001');
    expect(invoiceFileName('INV/2026 #7')).toBe('invoice-INV-2026-7.pdf');
    expect(prettyDate('2026-12-02')).toBe('2 Dec 2026');
  });
});

describe('invoice PDF', () => {
  const F = join(process.cwd(), 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-');
  const font = (n: string) => woffToSfnt(new Uint8Array(readFileSync(`${F}${n}-normal.woff`)));
  it('converts WOFF to a TrueType font', () => {
    const ttf = font('latin-400');
    expect(Array.from(ttf.subarray(0, 4))).toEqual([0, 1, 0, 0]);
  });
  it('builds a PDF that reads back with the right pages and metadata', async () => {
    const fonts = { regular: [font('latin-400'), font('latin-ext-400')], bold: [font('latin-600'), font('latin-ext-600')] };
    const items = Array.from({ length: 40 }, (_, i) => ({ description: `Item ${i + 1}, a fairly long description that wraps onto a second line in the table`, qty: '1', price: '10' }));
    const bytes = await buildInvoicePdf({
      paper: 'A4', fromName: 'Studio Łódź', fromDetails: 'Line one\nLine two', toName: 'Client', toDetails: '', number: 'INV-7', issueDate: '2026-12-02', dueDate: '',
      currency: currencyByCode('INR'), taxLabel: 'GST', taxPct: '18', discountType: 'percent', discount: '0', items, notes: 'Thanks', logo: null,
    }, fonts, new Date('2026-12-02T10:00:00Z'));
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(4); // 40 two-line rows fill three pages, totals land on the fourth
    expect(doc.getTitle()).toBe('Invoice INV-7');
    expect(doc.getAuthor()).toBe('Studio Łódź');
    expect(Math.round(doc.getPage(0).getWidth())).toBe(595);
  });
});
