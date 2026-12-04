import { describe, it, expect } from 'vitest';
import { comparePages, report } from './logic';

describe('comparePages', () => {
  it('finds word changes and extra pages', () => {
    const d = comparePages(['Revenue grew by ten percent.', 'Same'], ['Revenue grew by twelve percent.', 'Same', 'New page']);
    expect(d.map((x) => x.status)).toEqual(['changed', 'same', 'added']);
    expect(d[0].added).toBe(1);
    expect(d[0].removed).toBe(1);
    expect(d[2].added).toBe(2);
    expect(report('a.pdf', 'b.pdf', d)).toContain('Revenue grew by [-ten-]{+twelve+} percent.');
  });
});
