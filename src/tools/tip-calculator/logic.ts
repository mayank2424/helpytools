export type Rounding = 'none' | 'tip' | 'person';

export interface TipResult {
  tip: number;
  total: number;
  /** What each person pays (the higher share when cents do not split evenly). */
  perPerson: number;
  tipPerPerson: number;
  /** How many people pay one cent less than perPerson (0 when it splits evenly). */
  centLess: number;
  effectivePct: number;
}

/**
 * Tip and split, in whole cents. Rounding: 'tip' rounds the tip up to a whole unit, 'person' rounds each
 * person's share up to a whole unit (the extra goes to the tip).
 */
export function tipSplit(bill: number, pct: number, people: number, rounding: Rounding = 'none'): TipResult {
  const billC = Math.round(bill * 100);
  let tipC = Math.round(Number((billC * pct / 100).toPrecision(15)));
  if (rounding === 'tip') tipC = Math.ceil(tipC / 100) * 100;
  let totalC = billC + tipC;
  if (rounding === 'person') {
    const per = Math.ceil(totalC / people / 100) * 100;
    totalC = per * people;
    tipC = totalC - billC;
  }
  const high = Math.ceil(totalC / people);
  const centLess = high * people - totalC;
  return {
    tip: tipC / 100, total: totalC / 100, perPerson: high / 100, tipPerPerson: Math.round(tipC / people) / 100, centLess,
    effectivePct: billC ? Math.round((tipC / billC) * 10000) / 100 : 0,
  };
}
