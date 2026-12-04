export interface Discount { kind: 'pct' | 'amount'; value: number }

export interface DiscountResult {
  steps: { label: string; off: number; after: number }[];
  afterDiscounts: number;
  savings: number;
  /** Combined discount as a percent of the original price. */
  effectivePct: number;
  tax: number;
  final: number;
}

const r2 = (c: number) => Math.round(Number(c.toPrecision(15)));

/** Apply discounts one after another (each on the price left by the one before), then tax. In cents. */
export function applyDiscounts(price: number, discounts: Discount[], taxPct = 0): DiscountResult {
  const start = Math.round(price * 100);
  let cur = start;
  const steps: DiscountResult['steps'] = [];
  for (const d of discounts) {
    let off = d.kind === 'pct' ? r2((cur * d.value) / 100) : Math.round(d.value * 100);
    off = Math.min(off, cur);
    cur -= off;
    steps.push({ label: d.kind === 'pct' ? `${d.value}% off` : `${(d.value).toFixed(2)} off`, off: off / 100, after: cur / 100 });
  }
  const tax = r2((cur * taxPct) / 100);
  return {
    steps, afterDiscounts: cur / 100, savings: (start - cur) / 100,
    effectivePct: start ? Math.round(((start - cur) / start) * 10000) / 100 : 0,
    tax: tax / 100, final: (cur + tax) / 100,
  };
}
