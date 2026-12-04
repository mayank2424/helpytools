import { describe, it, expect } from 'vitest';
import { PACKS } from '../../src/data/packs';
import { toolBySlug } from '../../src/tools/registry';
import { compatible, stepUrl } from '../../src/kit/chain';
import { CATEGORIES } from '../../src/tools/categories';

describe('student packs', () => {
  it('has unique ids and 2 to 4 steps each', () => {
    expect(PACKS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(PACKS.map((p) => p.id)).size).toBe(PACKS.length);
    for (const p of PACKS) expect(p.steps.length, p.id).toBeGreaterThanOrEqual(2), expect(p.steps.length, p.id).toBeLessThanOrEqual(4);
  });

  it('every step is a live tool', () => {
    for (const p of PACKS) for (const s of p.steps) {
      const t = toolBySlug(s);
      expect(t, `${p.id}: ${s}`).toBeTruthy();
      expect(t!.hidden, `${p.id}: ${s} is hidden`).toBeFalsy();
    }
  });

  it('each step can take what the step before it makes', () => {
    for (const p of PACKS) for (let i = 1; i < p.steps.length; i++) {
      const a = toolBySlug(p.steps[i - 1])!, b = toolBySlug(p.steps[i])!;
      expect(compatible(a.outputs, b.accepts), `${p.id}: ${a.slug} -> ${b.slug}`).toBe(true);
    }
  });

  it('starts at the first step of the chain', () => {
    expect(stepUrl(PACKS[0].steps, 0)).toBe(`/${PACKS[0].steps[0]}?chain=${PACKS[0].steps.join(',')}&step=0`);
  });

  it('uses a real section for its look and keeps copy free of long dashes', () => {
    const ids = new Set(CATEGORIES.map((c) => c.id));
    for (const p of PACKS) {
      expect(ids.has(p.category), p.id).toBe(true);
      expect(`${p.title} ${p.blurb} ${p.when}`, p.id).not.toMatch(/[–—]/);
    }
  });
});
