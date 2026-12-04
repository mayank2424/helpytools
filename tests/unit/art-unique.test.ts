import { describe, it, expect } from 'vitest';
import { TOOLS } from '../../src/tools/registry';
import { toolArt } from '../../src/data/art';

describe('card art', () => {
  it('gives every listed tool its own picture', () => {
    const seen = new Map<string, string[]>();
    for (const t of TOOLS.filter((x) => !x.hidden)) {
      const svg = toolArt(t);
      seen.set(svg, [...(seen.get(svg) || []), t.slug]);
    }
    const dupes = [...seen.values()].filter((v) => v.length > 1);
    expect(dupes).toEqual([]);
  });
});
