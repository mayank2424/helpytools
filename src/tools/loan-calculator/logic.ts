import { round2 } from './money';

/** Monthly payment by the standard amortisation formula: P r (1 + r)^n / ((1 + r)^n - 1), r = annual rate / 12. */
export function monthlyPayment(principal: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 12 / 100;
  if (months <= 0) return NaN;
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

export interface Row { n: number; payment: number; principal: number; interest: number; balance: number }
export interface Schedule { payment: number; rows: Row[]; totalInterest: number; totalPaid: number; lastPayment: number }

/**
 * Month by month schedule in whole cents: the payment is rounded to the cent, interest each month is
 * rounded to the cent, and the last payment is adjusted so the balance ends at exactly zero.
 */
export function amortise(principal: number, annualRatePct: number, months: number): Schedule {
  const r = annualRatePct / 12 / 100;
  const pay = Math.round(round2(monthlyPayment(principal, annualRatePct, months)) * 100);
  let bal = Math.round(principal * 100);
  const rows: Row[] = [];
  let ti = 0, tp = 0;
  for (let n = 1; n <= months && bal > 0; n++) {
    const interest = Math.round(Number((bal * r).toPrecision(15)));
    let principalPart = pay - interest;
    let payment = pay;
    if (n === months || principalPart >= bal) { principalPart = bal; payment = bal + interest; }
    bal -= principalPart;
    ti += interest; tp += payment;
    rows.push({ n, payment: payment / 100, principal: principalPart / 100, interest: interest / 100, balance: bal / 100 });
  }
  return { payment: pay / 100, rows, totalInterest: ti / 100, totalPaid: tp / 100, lastPayment: rows.length ? rows[rows.length - 1].payment : 0 };
}

export interface YearRow { year: number; principal: number; interest: number; paid: number; balance: number }

/** Group a schedule by loan year (payments 1 to 12, 13 to 24, ...). */
export function byYear(rows: Row[]): YearRow[] {
  const out: YearRow[] = [];
  for (const r of rows) {
    const y = Math.ceil(r.n / 12);
    let cur = out[y - 1];
    if (!cur) { cur = { year: y, principal: 0, interest: 0, paid: 0, balance: 0 }; out.push(cur); }
    cur.principal = round2(cur.principal + r.principal); cur.interest = round2(cur.interest + r.interest);
    cur.paid = round2(cur.paid + r.payment); cur.balance = r.balance;
  }
  return out;
}

/** CSV of the schedule, plain numbers with 2 decimals. */
export function scheduleCsv(rows: Row[], startMonth?: { y: number; m: number }): string {
  const head = startMonth ? 'Payment,Month,Payment amount,Principal,Interest,Balance' : 'Payment,Payment amount,Principal,Interest,Balance';
  const lines = rows.map((r) => {
    const cols = [String(r.n)];
    if (startMonth) { const t = startMonth.y * 12 + startMonth.m - 1 + r.n - 1; cols.push(`${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`); }
    cols.push(r.payment.toFixed(2), r.principal.toFixed(2), r.interest.toFixed(2), r.balance.toFixed(2));
    return cols.join(',');
  });
  return [head, ...lines].join('\r\n') + '\r\n';
}
