/**
 * Every tool registers itself by having a `meta.ts` in its folder. Nothing to edit here when adding a tool.
 * Build-time only (Astro pages and endpoints import this).
 */
import type { ToolMeta } from '../kit/types';
import { CATEGORIES, type CategoryId } from './categories';

const modules = import.meta.glob<{ meta: ToolMeta }>('./*/meta.ts', { eager: true });

export const ALL_TOOLS: ToolMeta[] = Object.entries(modules)
  .map(([path, m]) => {
    const folder = path.split('/')[1];
    if (!m.meta) throw new Error(`${path} must export const meta`);
    if (m.meta.slug !== folder) throw new Error(`${path}: slug "${m.meta.slug}" must match its folder "${folder}"`);
    return m.meta;
  })
  .sort((a, b) => a.name.localeCompare(b.name));

// Preset pages inherit what their base tool accepts and needs, unless they say otherwise.
for (const t of ALL_TOOLS) {
  if (!t.base) continue;
  const b = ALL_TOOLS.find((x) => x.slug === t.base);
  if (!b) throw new Error(`${t.slug}: base tool "${t.base}" does not exist`);
  t.accepts ??= b.accepts;
  t.outputs ??= b.outputs;
  t.engine ??= b.engine;
  t.browsers ??= b.browsers;
}

/** Tools shown in listings, search and the sitemap. */
export const TOOLS: ToolMeta[] = ALL_TOOLS.filter((t) => !t.hidden);

export const toolBySlug = (slug: string) => ALL_TOOLS.find((t) => t.slug === slug);

export const toolsIn = (cat: CategoryId) => TOOLS.filter((t) => t.category === cat);

export const categoryCounts = () => Object.fromEntries(CATEGORIES.map((c) => [c.id, toolsIn(c.id).length])) as Record<CategoryId, number>;

/** Related tools: same category first, then shared keywords, excluding self. */
export function relatedTools(meta: ToolMeta, n = 6): ToolMeta[] {
  const score = (t: ToolMeta) => (t.category === meta.category ? 2 : 0) + t.keywords.filter((k) => meta.keywords.includes(k)).length
    + ((t.accepts || []).some((a) => (meta.outputs || []).includes(a)) ? 1 : 0);
  return TOOLS.filter((t) => t.slug !== meta.slug).map((t) => [t, score(t)] as const).filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name)).slice(0, n).map(([t]) => t);
}

/** Compact client index: what the palette, tray and Send to need. */
export interface ClientTool { s: string; n: string; c: CategoryId; d: string; k: string[]; a?: string[]; o?: string[] }
export const clientIndex = (): ClientTool[] => TOOLS.map((t) => ({ s: t.slug, n: t.name, c: t.category, d: t.summary, k: t.keywords, a: t.accepts, o: t.outputs }));
