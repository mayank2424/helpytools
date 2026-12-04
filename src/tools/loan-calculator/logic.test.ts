import { describe, it, expect } from 'vitest';
import { monthlyPayment, amortise, byYear, scheduleCsv } from './logic';
import { money, groupNumber, parseMoney, round2 } from './money';

describe('amortisation', () => {
  it('100,000 at 6% for 30 years', () => {
    expect(monthlyPayment(100000, 6, 360)).toBeCloseTo(599.5505251, 6);
    const s = amortise(100000, 6, 360);
    expect([s.payment, s.totalInterest, s.totalPaid, s.lastPayment, s.rows.length]).toEqual([599.55, 115838.45, 215838.45, 600, 360]);
    expect(s.rows[0]).toEqual({ n: 1, payment: 599.55, principal: 99.55, interest: 500, balance: 99900.45 });
    expect(s.rows[359].balance).toBe(0);
  });
  it('10 lakh at 8.5% for 20 years (Indian home loan example)', () => {
    const s = amortise(1000000, 8.5, 240);
    expect([s.payment, s.totalInterest, s.totalPaid, s.lastPayment]).toEqual([8678.23, 1082776.63, 2082776.63, 8679.66]);
    expect(s.rows[0]).toEqual({ n: 1, payment: 8678.23, principal: 1594.9, interest: 7083.33, balance: 998405.1 });
  });
  it('zero interest splits evenly and the last payment absorbs the cents', () => {
    const s = amortise(5000, 0, 12);
    expect([s.payment, s.totalInterest, s.totalPaid, s.lastPayment]).toEqual([416.67, 0, 5000, 416.63]);
  });
  it('groups by year and exports CSV', () => {
    const s = amortise(1200, 12, 12);
    const y = byYear(s.rows);
    expect(y.length).toBe(1);
    expect([y[0].paid, y[0].principal, y[0].balance]).toEqual([s.totalPaid, 1200, 0]);
    const csv = scheduleCsv(s.rows.slice(0, 2), { y: 2026, m: 12 });
    expect(csv).toBe('Payment,Month,Payment amount,Principal,Interest,Balance\r\n1,2026-12,106.62,94.62,12.00,1105.38\r\n2,2027-01,106.62,95.57,11.05,1009.81\r\n');
  });
});

describe('money', () => {
  it('groups in international and Indian styles', () => {
    expect(groupNumber(1234567.891)).toBe('1,234,567.89');
    expect(groupNumber(1234567.891, 'indian')).toBe('12,34,567.89');
    expect(groupNumber(100000, 'indian')).toBe('1,00,000.00');
    expect(groupNumber(999, 'indian')).toBe('999.00');
    expect(money(-5, '$')).toBe('-$5.00');
    expect(money(1500, 'CHF')).toBe('CHF 1,500.00');
    expect(money(1082776.63, '₹', 'indian')).toBe('₹10,82,776.63');
  });
  it('parses and rounds', () => {
    expect(parseMoney('$1,234.50')).toBe(1234.5);
    expect(parseMoney('1,00,000')).toBe(100000);
    expect(parseMoney('abc')).toBe(null);
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.675)).toBe(2.68);
    expect(round2(-1.005)).toBe(-1.01);
  });
});
