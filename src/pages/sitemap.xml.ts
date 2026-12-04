import { TOOLS } from '../tools/registry';
import { ROLES } from '../data/roles';
import { CATEGORIES } from '../tools/categories';

import { SITE as BRAND } from '../data/site';
const SITE = BRAND.url;
const BUILT = new Date().toISOString().slice(0, 10);

export const GET = () => {
  const paths = ['/', ...CATEGORIES.map((c) => `/${c.id}`), ...TOOLS.map((t) => `/${t.slug}`), '/chain', '/privacy', '/for', ...ROLES.map((r) => `/for/${r.id}`)];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
    .map((p) => `  <url><loc>${SITE}${p === '/' ? '' : p}</loc><lastmod>${BUILT}</lastmod></url>`).join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
