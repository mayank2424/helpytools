import { describe, it, expect } from 'vitest';
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORIES } from '../../src/tools/categories';
import { createHash } from 'node:crypto';

// The unreleased companion app must never be named. Its name is checked by hash, so this public test does not
// name it either.
const CLEANER = '29e9be4bc6000a5ec8a22f6c7a1cc354bcb119737650a4e90518dbe51957ced2';
const namesCleaner = (s: string) => (s.toLowerCase().match(/[a-z]+/g) || []).some((w) => createHash('sha256').update(w).digest('hex') === CLEANER);

const TOOLS_DIR = join(process.cwd(), 'src', 'tools');
const RESERVED = new Set([...CATEGORIES.map((c) => c.id), 'privacy', 'chain', 'search', 'for', 'pinned', 'open', 'tools', 'go', 'api', 'stats', 'og', 'fonts', 'engines', '404', 'sitemap']);
const folders = readdirSync(TOOLS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

describe('tool registry', () => {
  it('every tool folder has meta.ts and ui.ts (preset pages use their base tool ui.ts)', () => {
    for (const f of folders) {
      expect(existsSync(join(TOOLS_DIR, f, 'meta.ts')), `${f}/meta.ts`).toBe(true);
      const base = /\bbase:\s*'([a-z0-9-]+)'/.exec(readFileSync(join(TOOLS_DIR, f, 'meta.ts'), 'utf8'))?.[1];
      if (base) {
        expect(base === f, `${f} cannot be its own base`).toBe(false);
        expect(existsSync(join(TOOLS_DIR, base, 'ui.ts')), `${f}: base ${base}/ui.ts`).toBe(true);
        expect(/\bpreset:\s*\{/.test(readFileSync(join(TOOLS_DIR, f, 'meta.ts'), 'utf8')), `${f} has a base but no preset`).toBe(true);
      } else {
        expect(existsSync(join(TOOLS_DIR, f, 'ui.ts')), `${f}/ui.ts`).toBe(true);
      }
    }
  });
  it('metas are valid and slugs do not collide with site routes', async () => {
    for (const f of folders) {
      const { meta } = await import(`../../src/tools/${f}/meta.ts`);
      expect(meta.slug, f).toBe(f);
      expect(RESERVED.has(meta.slug), `${f} collides with a site route`).toBe(false);
      expect(meta.slug).toMatch(/^[a-z0-9][a-z0-9-]{1,60}$/);
      expect(meta.name.length, `${f} name`).toBeGreaterThan(2);
      expect(meta.summary.length, `${f} summary`).toBeGreaterThan(30);
      expect(meta.summary.length, `${f} summary`).toBeLessThan(200);
      expect(meta.steps.length, `${f} steps`).toBe(3);
      expect(meta.faq.length, `${f} faq`).toBeGreaterThanOrEqual(meta.hidden ? 1 : 2);
      expect(CATEGORIES.some((c) => c.id === meta.category), `${f} category`).toBe(true);
      const text = JSON.stringify(meta);
      expect(/[–—]/.test(text), `${f} has an en or em dash`).toBe(false);
      expect(namesCleaner(text), `${f} names the cleaner`).toBe(false);
    }
  });
  it('tool source has no dashes in user-facing strings and never names the cleaner', () => {
    for (const f of folders) {
      for (const file of readdirSync(join(TOOLS_DIR, f))) {
        if (!/\.(ts|astro)$/.test(file)) continue;
        const src = readFileSync(join(TOOLS_DIR, f, file), 'utf8');
        expect(/[–—]/.test(src), `${f}/${file} has an en or em dash`).toBe(false);
        expect(namesCleaner(src), `${f}/${file}`).toBe(false);
      }
    }
  });
});
