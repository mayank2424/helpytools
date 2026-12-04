import { describe, it, expect } from 'vitest';
import { series, axis, chartSvg } from './logic';

const T = [['city', 'amount', 'status'], ['Pune', '1,250', 'paid'], ['Delhi', '480', 'pending'], ['Pune', '2310', 'paid'], ['Mumbai', '', 'refunded'], ['Delhi', '920', 'paid']];

describe('csv chart', () => {
  it('totals, averages and counts by label', () => {
    expect(series(T, 0, 1, 'sum')).toMatchObject({ labels: ['Pune', 'Delhi', 'Mumbai'], values: [3560, 1400, 0], valueName: 'Total amount', labelName: 'city' });
    expect(series(T, 0, 1, 'average').values).toEqual([1780, 700, 0]);
    expect(series(T, 2, 1, 'count', { sort: 'value' })).toMatchObject({ labels: ['paid', 'pending', 'refunded'], values: [3, 1, 1], valueName: 'Rows' });
  });
  it('folds a long tail into Other', () => {
    const rows = [['k', 'v'], ...Array.from({ length: 20 }, (_, i) => [`k${i}`, String(i + 1)])];
    const s = series(rows, 0, 1, 'sum', { limit: 5, sort: 'value' });
    expect(s.labels.length).toBe(5);
    expect(s.labels[4]).toBe('Other (16)');
    expect(s.values.reduce((a, b) => a + b, 0)).toBe(210);
  });
  it('picks a round axis', () => {
    expect(axis(3560)).toEqual({ top: 4000, step: 1000 });
    expect(axis(7)).toEqual({ top: 8, step: 2 });
    expect(axis(0)).toEqual({ top: 1, step: 1 });
  });
  it('draws each chart type as SVG and escapes text', () => {
    const s = series([['a<b', 'n'], ['x&y', '2'], ['z', '3']], 0, 1, 'sum');
    for (const t of ['bar', 'line', 'pie'] as const) {
      const svg = chartSvg(s, t);
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg).toContain('x&amp;y');
      expect(svg).not.toContain('a<b');
    }
    expect(chartSvg(s, 'bar').match(/<rect /g)!.length).toBe(3);
    expect(chartSvg({ labels: [], values: [], valueName: '', labelName: '' }, 'bar')).toContain('Nothing to chart yet');
  });
});
