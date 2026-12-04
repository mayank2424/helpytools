/** Profession toolkits as JSON, for the build step that draws their share images (scripts/render-images.mjs). */
import type { APIRoute } from 'astro';
import { ROLES } from '../data/roles';

export const GET: APIRoute = () =>
  new Response(JSON.stringify(ROLES.map((r) => ({ id: r.id, name: r.name, plural: r.plural, headline: r.headline, tagline: r.tagline, tools: new Set(r.jobs.flatMap((j) => j.tools)).size }))), { headers: { 'content-type': 'application/json' } });
