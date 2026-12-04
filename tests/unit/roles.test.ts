import { describe, it, expect } from 'vitest';
import { ROLES } from '../../src/data/roles';
import { toolBySlug } from '../../src/tools/registry';
import { CATEGORIES } from '../../src/tools/categories';

describe('tools by profession', () => {
  it('every role lists real, visible tools and has four jobs', () => {
    expect(ROLES.length).toBe(6);
    for (const r of ROLES) {
      expect(CATEGORIES.some((c) => c.id === r.category), r.id).toBe(true);
      expect(r.jobs.length, r.id).toBe(4);
      for (const slug of [...r.top, ...r.jobs.flatMap((j) => j.tools)]) {
        const t = toolBySlug(slug);
        expect(t && !t.hidden, `${r.id}: ${slug}`).toBeTruthy();
      }
      for (const j of r.jobs) expect(new Set(j.tools).size, `${r.id} ${j.title} repeats a tool`).toBe(j.tools.length);
      expect(/[–—]/.test(JSON.stringify(r)), `${r.id} has a dash`).toBe(false);
    }
  });
});
