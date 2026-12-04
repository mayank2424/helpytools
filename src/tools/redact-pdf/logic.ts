/** Pure helpers for redact-pdf: search hits to boxes, overlap checks and summaries. */

/** A redaction area in visual page points, origin at the top left of the page as displayed. */
export interface Area { page: number; x: number; y: number; w: number; h: number }
export type Quad = [number, number, number, number, number, number, number, number];

/** Axis-aligned box around a quad, grown by `pad` points on each side. */
export function quadToArea(page: number, q: ArrayLike<number>, pad = 0.5): Area {
  const xs = [q[0], q[2], q[4], q[6]], ys = [q[1], q[3], q[5], q[7]];
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
  return { page, x: x0, y: y0, w: Math.max(...xs) + pad - x0, h: Math.max(...ys) + pad - y0 };
}

export const searchOptions = (matchCase: boolean) => (matchCase ? '' : 'ignore-case');

/** True when point (px, py) lies inside any area on `page`. */
export function insideAny(areas: Area[], page: number, px: number, py: number): boolean {
  return areas.some((a) => a.page === page && px >= a.x && px <= a.x + a.w && py >= a.y && py <= a.y + a.h);
}

/** "3 matches on 2 pages" */
export function hitSummary(hits: { page: number }[]): string {
  const pages = new Set(hits.map((h) => h.page)).size;
  if (!hits.length) return 'No matches.';
  return `${hits.length} ${hits.length === 1 ? 'match' : 'matches'} on ${pages} ${pages === 1 ? 'page' : 'pages'}`;
}

/** Drop areas that are (almost) the same as one already in the list, so searching twice does not double up. */
export function addUnique(list: Area[], add: Area[]): Area[] {
  const same = (a: Area, b: Area) => a.page === b.page && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1;
  const out = [...list];
  for (const a of add) if (!out.some((b) => same(a, b))) out.push(a);
  return out;
}
